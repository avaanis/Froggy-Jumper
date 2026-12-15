# Froggy and Jumper Explore the World

A Google Docs style single document with tabs, synced live across devices through Firebase Realtime Database. Plain static site: no install, no build.

## Put it on GitHub Pages
1. Upload every file in this folder to the root of your repo (replace any older files).
2. Settings > Pages > Deploy from a branch > main / root.

## Firebase rules
Realtime Database > Rules:

    { "rules": { ".read": false, ".write": false, "d_530eca068211993dc59b125ccef13f861a6739ec": { ".read": true, ".write": true } } }

## Files
- index.html, style.css, script.js: the site
- globe.png, favicon.png: made from the globe image
- To change the password, replace HASH in script.js with the SHA-256 of the new lowercase password, and the rules path with d_ plus the first 40 characters of the SHA-256 of "froggy:" followed by that password.
