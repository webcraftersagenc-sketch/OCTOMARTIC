# Tawsil React Landing Page

Responsive Arabic RTL landing page based on the supplied Tawsil screenshot.

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Notes
- Built with React + Vite.
- Uses `lucide-react` for interface icons.
- Includes responsive navigation, dark-mode toggle, interactive 60-cell selector, and a six-digit tracking form.
- The tracking form currently validates input on the frontend. Connect `submitTracking` in `src/main.jsx` to your backend/API to retrieve real shipment status.
- Replace the sample support email and any placeholder links with your real business details.
