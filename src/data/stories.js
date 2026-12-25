// The guided visit inside each project. Positions are in screen widths, measured
// from the top left of the picture. at: centre x, centre y, width (and height)
// to look at. tap: the real button that leads to the next step.
export const stories = {
  loralaiops: [
    { shot: 'dashboard-light', at: [0.56, 0.29, 0.92], say: 'The day at a glance. Seven orders are waiting to go out.', tap: [0.94, 0.098], label: 'New order' },
    { shot: 'new-order', at: [0.37, 0.205, 0.58, 0.34], say: "Staff type a phone number, and a returning customer's details fill in.", live: 'phone', tap: [0.9, 0.205], label: 'Add bottles', skip: true },
    { shot: 'new-order', at: [0.77, 0.345, 0.5, 0.45], say: 'Press plus on a bottle. The total and the cash to collect follow.', live: 'bottles', tap: [0.884, 0.543], label: 'Save and confirm' },
    { shot: 'order-detail', at: [0.8, 0.5, 0.5], say: 'Every step lands on the timeline, from draft to delivered.', tap: [0.963, 0.342], label: 'Open the parcel' },
    { shot: 'shipments', at: [0.5, 0.36, 1], say: 'Dispatch sees each parcel, where it is and what the courier must collect.', tap: [0.072, 0.355], label: 'Cash on delivery' },
    { shot: 'cash-on-delivery', at: [0.58, 0.24, 0.84], say: 'Money the couriers still owe is tracked by age until it arrives.' },
  ],
  'kaamlo-web': [
    { shot: 'customer-home', at: [0.5, 0.3, 1], say: 'A customer needs something fixed at home.', tap: [0.11, 0.3], label: 'Home repairs' },
    { shot: 'service-and-rate-card', at: [0.5, 0.31, 1], say: 'The rates are there before anyone books.', tap: [0.826, 0.403], label: 'Book now' },
    { shot: 'booking', at: [0.38, 0.35, 0.76], say: 'Booking takes three steps: what, when and price.', tap: [0.355, 0.573], label: 'Continue' },
    { shot: 'dispatch', at: [0.5, 0.33, 1], say: 'At the operations desk, the job waits for a professional.', tap: [0.389, 0.392], label: 'Assign the nearest' },
    { shot: 'professional-jobs', at: [0.5, 0.5, 1], say: 'The professional sees the time, the place and the price.', tap: [0.305, 0.729], label: 'Open the job' },
    { shot: 'operations-overview', at: [0.58, 0.36, 0.84], say: 'And the desk watches the whole city on one map.' },
  ],
  'kaamlo-android': [
    { shot: 'c-home', at: [0.5, 1.08, 1.05, 2.3], say: 'One app. A customer opens it and sees this.', tap: [0.26, 1.2], label: 'Home repairs' },
    { shot: 'c-service', at: [0.5, 1.3, 1.05, 1.75], say: 'The rate card comes first, so there are no surprises.', tap: [0.42, 1.27], label: 'Pick a job' },
    { shot: 'c-book', at: [0.5, 1.0, 1.05, 1.9], say: 'Step one of three: what needs doing.', tap: [0.882, 1.003], label: 'Add it' },
    { shot: 'a-dispatch', at: [0.5, 0.95, 1.05, 1.8], say: 'The same app, now in the hands of the operations desk.', tap: [0.503, 1.25], label: 'Assign the nearest' },
    { shot: 'p-myjobs', at: [0.5, 1.2, 1.05, 2.0], say: 'And now for the professional who takes the job.', tap: [0.3, 2.085], label: 'Earnings' },
    { shot: 'p-earn', at: [0.5, 0.95, 1.05, 1.75], say: 'Earnings and commission are already worked out.' },
  ],
  inkrush: [
    { shot: 'home', at: [0.5, 0.38, 1], say: 'Rooms are live, and nobody needs an account.', tap: [0.284, 0.543], label: 'Practice canvas' },
    { shot: 'practice', at: [0.5, 0.36, 0.98], say: 'This canvas works. Go on, draw something.', draw: [0.2316, 0.138, 0.879, 0.624], tap: [0.863, 0.086], label: 'Ready to play' },
    { shot: 'themes', at: [0.5, 0.52, 1], say: 'Eight themes, and each one looks like a different app.', tap: [0.568, 0.44], label: 'Pick a theme' },
    { shot: 'account', at: [0.5, 0.36, 0.72], say: 'Guests can sign up later and keep their record.' },
  ],
  nafaflow: [
    { shot: 'dashboard', at: [0.58, 0.27, 0.86], say: 'Eight cancelled slots are still open, and that is money at risk.', tap: [0.915, 0.189], label: 'Review cases' },
    { shot: 'recovery', at: [0.58, 0.28, 0.86], say: 'Every cancellation becomes a case, so no empty time is forgotten.', tap: [0.94, 0.177], label: 'Open a case' },
    { shot: 'waitlist', at: [0.58, 0.28, 0.86], say: 'The waitlist shows who wants an earlier time, and how urgently.', tap: [0.806, 0.19], label: 'Fill the slot' },
    { shot: 'calendar', at: [0.57, 0.3, 0.88], say: 'Bookings, cancellations and refilled slots share one calendar.' },
  ],
  'campus-connect': [
    { shot: 'feed', at: [0.5, 0.29, 1], say: "A student opens the department's feed.", tap: [0.38, 0.545], label: 'Read the post' },
    { shot: 'post', at: [0.6, 0.29, 0.84], say: 'Classmates and moderators help in the comments.', tap: [0.85, 0.023], label: 'New post' },
    { shot: 'new-post', at: [0.58, 0.3, 0.86], say: 'Posts can carry images, video, audio and documents.', tap: [0.92, 0.515], label: 'Publish post' },
    { shot: 'club', at: [0.5, 0.29, 1], say: 'Every club has its own space.', tap: [0.052, 0.152], label: 'Events' },
    { shot: 'event', at: [0.5, 0.25, 1], say: 'Events come with a date, a time and a room.', tap: [0.972, 0.022], label: 'Switch to an admin' },
    { shot: 'admin', at: [0.58, 0.26, 0.86], say: 'Admins approve clubs and decide what each role can do.' },
  ],
  'fusion-trail': [
    { shot: 'home', at: [0.5, 0.29, 1], say: 'This is where a visitor lands.', tap: [0.342, 0.034], label: 'Automation' },
    { shot: 'automation-demo', at: [0.5, 0.4, 0.92], say: 'They can watch an automation run, step by step.', tap: [0.857, 0.278], label: 'Run again' },
    { shot: 'savings-estimator', at: [0.5, 0.28, 0.96], say: 'These sliders work. Drag one, and see what automation could save.', live: 'savings', tap: [0.585, 0.46], label: 'Get an estimate' },
    { shot: 'free-tools', at: [0.5, 0.36, 0.98], say: 'There are more than 40 free tools too.', tap: [0.652, 0.25], label: 'Invoice' },
    { shot: 'invoice-generator', at: [0.5, 0.58, 0.94], say: 'Fill in the form and the invoice builds itself.' },
  ],
}
