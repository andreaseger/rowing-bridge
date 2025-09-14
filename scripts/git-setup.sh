#!/usr/bin/env bash

echo $(pwd)
mkdir -p .git/hooks
cp .git-setup/hooks/* .git/hooks/

if ! grep -Fxq "[diff \"sopsdiffer\"]" .git/config; then
  cat .git-setup/config >> .git/config
fi

echo "Git setup complete"