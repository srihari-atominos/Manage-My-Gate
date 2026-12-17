/** The canned greeting shown when the assistant opens on an empty chat. */
export function buildWelcomeMessage(user: any) {
  const firstName = user?.name ? `, ${String(user.name).trim().split(' ')[0]}` : '';
  const unitNo = user?.unitNumber || user?.unit || user?.villaNumber || '';
  const unitSuffix = unitNo ? ` for Unit ${unitNo}` : '';
  return {
    id: 'welcome_assistant',
    sender: 'assistant' as const,
    text: `Hi${firstName}! I'm Nexa, your NAHOM assistant. How can I help you${unitSuffix} today? You can speak or type to check expenses, unpaid invoices, amenities, bookings, complaints, visitors, or notices.`,
    timestamp: Date.now(),
  };
}
