
#!/bin/sh
ENCRYPTED_FILES=`find . -type f -regex ".*\.secret\(\.yaml\|\.json\)?\$"`
for FILE in ${ENCRYPTED_FILES}; do
  DECRYPTED_FILE=`echo "$FILE" | sed 's/\.secret\./.decrypt./g'`
  echo "Decrypting $FILE"
  sops --decrypt $FILE > $DECRYPTED_FILE
done

