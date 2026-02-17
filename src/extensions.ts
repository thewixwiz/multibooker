import { app } from '@wix/astro/builders';
import multibookDashboardPage from './extensions/dashboard/pages/multibook/multibook.extension.ts';
import bookingPageWidget from './extensions/site/widgets/booking-page/booking-page.extension.ts';

export default app()
  .use(multibookDashboardPage)
  .use(bookingPageWidget)
