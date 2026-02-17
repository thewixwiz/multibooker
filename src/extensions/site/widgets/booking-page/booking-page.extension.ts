import { extensions } from '@wix/astro/builders';

export default extensions.customElement({
  id: '06d93ad8-cdb3-4eb2-9c2d-adb8f77116d2',
  name: 'booking-page',
  width: {
    defaultWidth: 450,
    allowStretch: true
  },
  height: {
    defaultHeight: 250
  },
  installation: {
    autoAdd: true
  },
  presets: [
    {
      id: 'd39e4dd8-9a3f-469f-b915-28912b3ff6fe',
      name: 'Booking page',
      thumbnailUrl: 'https://wpbookingcalendar.com/wp-content/uploads/2025/05/booking-calendar-selection-days-change-over-11.png',
    },
  ],
  tagName: 'booking-page',
  element: './extensions/site/widgets/booking-page/booking-page.tsx',
  settings: './extensions/site/widgets/booking-page/booking-page.panel.tsx',
});
