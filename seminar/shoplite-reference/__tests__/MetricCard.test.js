import React from 'react';
import { render, screen } from '@testing-library/react-native';
import MetricCard from '../src/components/MetricCard';

describe('MetricCard', () => {
  it('shows the label and the value', () => {
    render(<MetricCard label="Orders" value={128} />);
    expect(screen.getByText('Orders')).toBeTruthy();
    expect(screen.getByText('128')).toBeTruthy();
  });
});
