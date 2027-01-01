import { fireEvent, render } from '@testing-library/react-native';
import { AppButton } from '@/components/ui/AppButton';
import { StatusView } from '@/components/ui/StatusView';
import { TextField } from '@/components/ui/TextField';

describe('AppButton', () => {
  it('calls onPress and exposes an accessible button', async () => {
    const onPress = jest.fn();
    const { getByRole, getByText } = await render(<AppButton title="Continue" onPress={onPress} />);
    expect(getByText('Continue')).toBeTruthy();
    await fireEvent.press(getByRole('button', { name: 'Continue' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled or loading', async () => {
    const onPress = jest.fn();
    const { getByRole, rerender } = await render(<AppButton title="Pay" onPress={onPress} disabled />);
    await fireEvent.press(getByRole('button', { name: 'Pay' }));
    expect(onPress).not.toHaveBeenCalled();

    await rerender(<AppButton title="Pay" onPress={onPress} loading />);
    await fireEvent.press(getByRole('button', { name: 'Pay' }));
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('StatusView', () => {
  it('shows the result title and message for each status', async () => {
    const { getByText, rerender } = await render(
      <StatusView status="pending" title="Transfer pending" message="Waiting for the bank." />,
    );
    expect(getByText('Transfer pending')).toBeTruthy();
    expect(getByText('Waiting for the bank.')).toBeTruthy();
    expect(getByText('clock-outline')).toBeTruthy();

    await rerender(<StatusView status="failed" title="Transfer failed" />);
    expect(getByText('Transfer failed')).toBeTruthy();
    expect(getByText('close-circle-outline')).toBeTruthy();
  });
});

describe('TextField', () => {
  it('shows the label and error, and passes typed text to onChangeText', async () => {
    const onChangeText = jest.fn();
    const { getByText, getByLabelText } = await render(
      <TextField label="Phone number" value="" onChangeText={onChangeText} error="Phone number is required." />,
    );
    expect(getByText('Phone number')).toBeTruthy();
    expect(getByText('Phone number is required.')).toBeTruthy();
    await fireEvent.changeText(getByLabelText('Phone number'), '0803');
    expect(onChangeText).toHaveBeenCalledWith('0803');
  });
});
