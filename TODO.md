# TODO

## Next

- [ ] Scenarios for the newer simulation features (they are only reachable from a connection's menu):
  - **Retry storm**: a small overload that retries turn into an outage.
  - **Bad instance**: a load balancer with one failing target, where a circuit breaker takes success from about half to about 90%.

## Simulation

- [ ] Fail a single instance instead of all of a node's instances.
- [ ] Autoscaling.
- [ ] Show circuit breaker changes in the timeline's event list.

## Editing

- [ ] Multi-select.
- [ ] Snapping.
- [ ] Group boxes.

## Accessibility

- [ ] Reach and operate canvas nodes from the keyboard.

## Housekeeping

- [ ] Add a description and preview image to `index.html`, so shared links look right in chat.
- [ ] Minor and patch package updates.

## Check by hand

- [ ] **Share** copies the link to the clipboard in a normal browser.
- [ ] The [live demo](https://archflow-app.pages.dev/) has the current features.
- [ ] Touch and layout on a real phone, including the capacity report covering part of the canvas while simulating.
- [ ] Safari and Firefox.

## Known limits

- A few heavily overloaded diagrams with retries never settle on one answer (about 1 in 2,000 random ones), so their figures are approximate.
- Fit view does not allow for the bottom sheet on phones.
