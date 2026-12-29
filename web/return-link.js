// A correlation ID, NOT a credential, permission or signed receipt.
const ATTEMPT = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export function returnLink(href) {
  const url = new URL(href);
  const values = url.searchParams.getAll('attempt');
  if (values.length !== 1 || !ATTEMPT.test(values[0])) return null;
  return 'sessionlab://return?attempt=' + values[0];
}
