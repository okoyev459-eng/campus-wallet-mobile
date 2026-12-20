/* Jest setup: keep tests fast and avoid native-only modules. */
/* global jest */

// The mock backend waits a few hundred milliseconds to look like a network.
// Tests do not need that wait.
jest.mock('./src/services/mock/mockDb', () => {
  const actual = jest.requireActual('./src/services/mock/mockDb');
  actual.setMockLatency(0);
  return actual;
});

// Icons load a font on device. In tests a simple text placeholder is enough.
jest.mock('@expo/vector-icons', () => {
  const React = jest.requireActual('react');
  const { Text } = jest.requireActual('react-native');
  return {
    MaterialCommunityIcons: ({ name }) => React.createElement(Text, null, name),
  };
});

jest.mock('expo-linear-gradient', () => {
  const React = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    LinearGradient: ({ children, ...props }) => React.createElement(View, props, children),
  };
});

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(async () => true),
  getStringAsync: jest.fn(async () => ''),
}));
