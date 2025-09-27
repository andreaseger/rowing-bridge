# Rowing Bridge Documentation

This directory contains documentation for the Rowing Bridge project, which bridges rowing machine data to various fitness platforms.

## SmartRow Integration

### Force Curve Parsing (NEW!)

- **[Quick Start Guide](./smartrow-force-curve-quickstart.md)** - Get started with force curves in 5 minutes
- **[Complete Documentation](./smartrow-force-curve-parsing.md)** - Comprehensive guide to force curve parsing
- **[API Reference](./smartrow-force-curve-api.md)** - Complete API documentation for developers

### Protocol Documentation

- **[SmartRow Protocol](./refs/smartrow_protocol.md)** - Complete SmartRow protocol specification

## Reference Materials

### Standards & Specifications

- **[FTMS v1.0](./refs/FTMS_v1.0.pdf)** - Fitness Machine Service Bluetooth specification
- **[FTMP v1.0](./refs/FTMP_v1.0.pdf)** - Fitness Machine Profile specification
- **[ANT+ Documentation](./refs/)** - Various ANT+ protocol documents

### Proof of Concepts

- **[Go PoCs](./poc_go/)** - Go-based proof of concept implementations
- **[Python PoCs](./poc_python/)** - Python-based proof of concept implementations
- **[Web PoCs](./poc_web/)** - Web-based proof of concept implementations

## Security

### Network Keys

- **[Network Key Management](./network-key.md)** - Documentation for network key handling
- **[Encrypted Keys](./network-keys.secret.yaml)** - Encrypted network keys (use `sops` to decrypt)

## Development

### Force Curve Analysis

- **[Analysis Files](./refs/smartrow-force-curve/)** - Raw analysis and reverse engineering files

## Getting Started

1. **For SmartRow Force Curves**: Start with the [Quick Start Guide](./smartrow-force-curve-quickstart.md)
2. **For Protocol Details**: See [SmartRow Protocol](./refs/smartrow_protocol.md)
3. **For API Integration**: Check the [API Reference](./smartrow-force-curve-api.md)

## Project Structure

```
docs/
├── README.md                              # This file
├── smartrow-force-curve-quickstart.md    # Quick start guide
├── smartrow-force-curve-parsing.md       # Complete force curve guide
├── smartrow-force-curve-api.md           # API reference
├── network-key.md                        # Network key documentation
├── refs/                                 # Reference materials
│   ├── smartrow_protocol.md              # SmartRow protocol spec
│   ├── smartrow-force-curve/             # Force curve analysis files
│   ├── FTMS_v1.0.pdf                    # Bluetooth FTMS spec
│   └── ...                              # Other reference docs
├── poc_go/                               # Go proof of concepts
├── poc_python/                           # Python proof of concepts
└── poc_web/                              # Web proof of concepts
```

## Recent Updates

### 2025-01-XX - Force Curve Parsing

- ✅ **Reverse engineered SmartRow force curve protocol**
- ✅ **Implemented complete x/y/z frame parsing**
- ✅ **Added force curve data to SmartRowValues**
- ✅ **Created comprehensive test suite (1600+ assertions)**
- ✅ **Added real-time force curve support**
- ✅ **Documented complete API and usage patterns**

### Key Features

- **Automatic parsing**: Force curves parsed automatically with existing `parseSmartRowEvent`
- **Real-time data**: Get force curves as they happen during rowing
- **Complete strokes**: 15 force samples per stroke (catch to finish)
- **History tracking**: Last 10 strokes automatically maintained
- **Robust error handling**: Graceful handling of missing/invalid frames
- **Comprehensive testing**: Validated with real SmartRow recording data

## Contributing

When adding new documentation:

1. **Follow existing patterns**: Use similar structure and formatting
2. **Add cross-references**: Link to related documents
3. **Update this README**: Add new documents to the structure above
4. **Include examples**: Provide practical code examples
5. **Test documentation**: Ensure code examples actually work

## Support

For questions about:

- **Force curve parsing**: See the [API Reference](./smartrow-force-curve-api.md)
- **Protocol details**: Check [SmartRow Protocol](./refs/smartrow_protocol.md)
- **Implementation**: Look at [test examples](../src/tests/smartrow_force_curve_integration.test.ts)
