// Stands in for the Paystack window: remembers what the site asked for and reports a successful payment.
export const usePaystackPayment = () => ({ config, onSuccess }) => {
  window.paystackRequest = JSON.parse(JSON.stringify(config));
  onSuccess({ reference: 'test' });
};
