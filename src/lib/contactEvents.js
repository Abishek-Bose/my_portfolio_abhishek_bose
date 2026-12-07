// Lets a call-to-action elsewhere on the page (the hero's "Book a call") ask the
// contact form, a separate component that is already mounted, to tick
// "Call me back", without lifting the form's state up to the page.
export const REQUEST_CALL_EVENT = "portfolio:request-call";

export function requestCall() {
  window.dispatchEvent(new Event(REQUEST_CALL_EVENT));
}
