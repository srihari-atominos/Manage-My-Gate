import { isResidentOnly } from '../residentLook';

const user = (roleName: string, permissions: string[] = []) => ({ role: roleName, permissions }) as any;

it('is on for people who only live here', () => {
  expect(isResidentOnly(user('Resident Owner', ['visitor:resident']))).toBe(true);
  expect(isResidentOnly(user('Tenant'))).toBe(true);
});

it('is off for every role that works here', () => {
  for (const role of ['Community Admin', 'Security Guard', 'Facility Manager', 'Household Staff', 'Technician']) {
    expect([role, isResidentOnly(user(role))]).toEqual([role, false]);
  }
  expect(isResidentOnly(user('Resident Owner', ['visitor.admin']))).toBe(false);
  expect(isResidentOnly(null)).toBe(false);
});
