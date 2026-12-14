/** Average number of times a request is sent, when each attempt fails with the same probability. */
export const expectedAttempts = (failure: number, retries: number): number => {
  let attempts = 0;
  for (let i = 0; i <= retries; i++) {
    attempts += failure ** i;
  }
  return attempts;
};
