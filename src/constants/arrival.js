// WHERE THE ARRIVAL PAGE FINDS ITS BACKEND.
//
// Empty = no Worker: the page stays on the no-setup WhatsApp draft, and a room
// sign-in is recorded only on the operations sync channel (live boards get it,
// a board opened later does not).
//
// Set this to the deployed arrival Worker origin, e.g.
//   export const ARRIVAL_WORKER_URL = 'https://oyo-90631-arrival.<account>.workers.dev';
// and both the alert (/alert) and the durable sign-in (/signin) use it. The
// dashboard then polls /signins, so a guest who scans while every board is
// closed is still shown as signed in when one opens. See README.
export const ARRIVAL_WORKER_URL = 'https://oyo-90631-arrival.royscompany.workers.dev';
