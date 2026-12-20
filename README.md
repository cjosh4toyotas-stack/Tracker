# Tracker

Client-facing rail progress map for new Toyotas coming to McGrath Toyota of Iowa City.

- **Client page:** `index.html?v=CODE` (each vehicle gets a random 6-character code)
- **Admin page:** `admin.html` (enter locations from Dealer Daily, publish, copy the client link)
- **Data:** `vehicles/CODE.json` (no customer names are ever stored)
- **Demo:** `index.html?v=DEMO01`

## Setup
1. Create the repo, upload these files, turn on GitHub Pages (Settings → Pages → main / root).
2. Make a fine-grained token: GitHub → Settings → Developer settings → Fine-grained tokens → this repo only → Contents: Read and write.
3. Open `admin.html`, paste the token under GitHub settings, save. It stays in that browser only.

Map imagery: Esri World Imagery. Rail lines: OpenRailwayMap. Location search: OpenStreetMap Nominatim.
