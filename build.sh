#!/bin/sh
# Rebuilds public/toys.js after a change in client/. Needs: npm i --no-save three cannon-es esbuild
npx esbuild client/toys.js --bundle --minify --format=esm --outfile=public/toys.js
