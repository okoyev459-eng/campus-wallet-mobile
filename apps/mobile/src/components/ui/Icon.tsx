import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

type IconProps = {
  name: IconName;
  size?: number;
  color?: string;
};

/** Single icon wrapper so every screen uses the same icon set. */
export function Icon({ name, size = 20, color = '#1E1233' }: IconProps) {
  return <MaterialCommunityIcons name={name} size={size} color={color} />;
}
