package main

import (
	"context"
	"encoding/binary"
	"fmt"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-ble/ble"
	"github.com/go-ble/ble/linux"
)

// FTMS UUIDs
var (
	ftmsServiceUUID          = ble.MustParse("1826")
	indoorRowingDataCharUUID = ble.MustParse("2ad1")
)

// parseRowingData decodes FTMS Indoor Rowing Data (0x2AD1)
func parseRowingData(data []byte) {
	if len(data) < 3 {
		fmt.Println("Rowing Data: too short")
		return
	}

	flags := binary.LittleEndian.Uint16(data[0:2])
	offset := 2

	result := map[string]interface{}{}

	// Stroke Rate (uint8, strokes/min * 0.5)
	strokeRate := float32(data[offset]) / 2.0
	result["stroke_rate_spm"] = strokeRate
	offset++

	// Stroke Count (uint16)
	strokeCount := binary.LittleEndian.Uint16(data[offset : offset+2])
	result["stroke_count"] = strokeCount
	offset += 2

	if flags&(1<<2) != 0 && len(data) >= offset+3 { // Total Distance (3 bytes)
		totalDistance := uint32(data[offset]) |
			uint32(data[offset+1])<<8 |
			uint32(data[offset+2])<<16
		result["total_distance_m"] = totalDistance
		offset += 3
	}

	if flags&(1<<3) != 0 && len(data) >= offset+2 { // Instantaneous Pace
		pace := binary.LittleEndian.Uint16(data[offset : offset+2])
		result["pace_s_per_500m"] = pace
		offset += 2
	}

	if flags&(1<<5) != 0 && len(data) >= offset+2 { // Instantaneous Power
		power := int16(binary.LittleEndian.Uint16(data[offset : offset+2]))
		result["power_watts"] = power
		offset += 2
	}

	if flags&(1<<11) != 0 && len(data) >= offset+2 { // Elapsed Time
		elapsed := binary.LittleEndian.Uint16(data[offset : offset+2])
		result["elapsed_time_s"] = elapsed
		offset += 2
	}

	fmt.Println("Rowing Data:", result)
}

func main() {
	// Use HCI device 0
	d, err := linux.NewDevice()
	if err != nil {
		log.Fatalf("can't new device : %s", err)
	}
	ble.SetDefaultDevice(d)

	fmt.Println("🔍 Scanning for FTMS devices...")
	filter := func(a ble.Advertisement) bool {
		for _, u := range a.Services() {
			if u.Equal(ftmsServiceUUID) {
				return true
			}
		}
		return false
	}

	// Retry connect up to 3 times
	var client ble.Client
	for i := 0; i < 3; i++ {
		client, err = ble.Connect(context.Background(), filter)
		if err == nil {
			break
		}
		log.Printf("⚠️ Connect attempt %d failed: %s", i+1, err)
		time.Sleep(2 * time.Second)
	}
	if client == nil {
		log.Fatalf("can't connect after retries: %s", err)
	}
	fmt.Printf("✅ Connected to %s\n", client.Addr().String())

	// Discover services
	profile, err := client.DiscoverProfile(true)
	if err != nil {
		log.Fatalf("can't discover profile: %s", err)
	}

	// Find Indoor Rowing Data characteristic
	var rowingChar *ble.Characteristic
	for _, s := range profile.Services {
		if s.UUID.Equal(ftmsServiceUUID) {
			for _, c := range s.Characteristics {
				if c.UUID.Equal(indoorRowingDataCharUUID) {
					rowingChar = c
					break
				}
			}
		}
	}
	if rowingChar == nil {
		log.Fatalf("Indoor Rowing Data characteristic not found")
	}

	// Enable notifications explicitly by writing to CCCD
	if len(rowingChar.Descriptors) > 0 {
		cccd := rowingChar.Descriptors[0]
		err = client.WriteDescriptor(cccd, []byte{0x01, 0x00})
		if err != nil {
			log.Printf("⚠️ Failed to write CCCD directly: %s", err)
		} else {
			fmt.Println("✅ CCCD written (notifications enabled)")
		}
	}

	// Subscribe to notifications
	fmt.Println("📡 Subscribing to Indoor Rowing Data...")
	err = client.Subscribe(rowingChar, false, func(req []byte) {
		parseRowingData(req)
	})
	if err != nil {
		log.Fatalf("can't subscribe: %s", err)
	}

	// Handle Ctrl+C properly
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)

	<-sig
	signal.Stop(sig) // stop default Go handler
	fmt.Println("\n👋 Exiting...")

	// Cancel connection cleanly
	client.CancelConnection()
	time.Sleep(500 * time.Millisecond)
}
