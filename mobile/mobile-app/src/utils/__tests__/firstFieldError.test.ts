import { parseBackendError, firstFieldError } from '../validation';

const validationError = (details: any) => ({
  response: { status: 400, data: { message: 'Validation failed. Please correct the invalid fields.', details } },
});

describe('validation error messages', () => {
  it('shows the server reason for the field', () => {
    const err = validationError([{ field: 'validity.endDate', message: 'Validity end date must be after the start date' }]);
    expect(parseBackendError(err)).toEqual({
      userMessage: 'Validity end date must be after the start date',
      field: 'validity.endDate',
      isDuplicate: false,
    });
  });

  it('skips the meaningless default and falls back when there is nothing useful', () => {
    expect(firstFieldError(validationError([{ field: 'x', message: 'Invalid value' }]))).toBeNull();
    expect(parseBackendError(validationError(undefined)).userMessage).toMatch(/check your inputs/i);
  });
});
