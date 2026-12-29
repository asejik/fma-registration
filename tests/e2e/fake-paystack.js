// Stands in for the Paystack window: remembers what the site asked for and reports a successful payment.
export const usePaystackPayment = () => ({ config, onSuccess }) => {
  const reference = crypto.randomUUID();
  window.paystackRequest = { ...JSON.parse(JSON.stringify(config)), reference };
  onSuccess({ reference });
};
