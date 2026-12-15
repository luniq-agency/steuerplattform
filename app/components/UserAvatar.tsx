'use client';

import { Avatar } from 'primereact/avatar';
import { useAuth } from '../context/AuthContext';
import Image from 'next/image';
import { User } from '../types/Database';

interface Props {
  backgroundColor?: string;
  color?: string;
  collapsed?: boolean;
  fontSize: number;
  height?: number;
  onClick?: () => void;
  user?: User;
  width: number;
}

export function UserAvatar({ backgroundColor, color, collapsed, fontSize, height, onClick, user, width }: Props) {
  const { userProfile: eingeloggt } = useAuth();
  // Vorher wurde `user` ignoriert → im Verlauf stand bei jedem Eintrag die eigene Initiale („E“)
  const userProfile = user ?? eingeloggt;

  const finalHeight = height ? height : width;

  const label = userProfile
    ? `${userProfile.vorname?.[0] ?? ''}${userProfile.nachname?.[0] ?? ''}`.toUpperCase() || (userProfile.email?.[0] ?? '?').toUpperCase()
    : '?';
  if (!userProfile?.avatar)
    return (
      <Avatar
        label={label}
        onClick={onClick}
        shape="circle"
        style={{
          backgroundColor: 'var(--secondary)',
          color: 'var(--text-primary)',
          flexShrink: 0,
          fontSize,
          fontWeight: 700,
          height: finalHeight,
          maxHeight: width,
          maxWidth: width,
          width,
        }}
      />
    );

  return (
    <img
      alt={`${userProfile.vorname} ${userProfile.nachname}`}
      style={{ borderRadius: '200%', height, width }}
      src={userProfile.avatar}
    />
  );
}

export function UserAvatarOther({ backgroundColor = 'var(--primary-5)', color = 'var(--primary)', fontSize, height, user, width = 32 }: Props) {
  const firstName = user?.vorname ? user.vorname.slice(0, 1).toUpperCase() : (user?.email ?? '?').slice(0, 2).toUpperCase();
  const lastName = user?.nachname ? user.nachname.slice(0, 1).toUpperCase() : '';
  const label = `${firstName}${lastName}`;

  if (!user) return <Avatar label="?" shape="circle" />;

  if (!user?.avatar)
    return (
      <Avatar
        label={label}
        shape="circle"
        style={{
          backgroundColor,
          color,
          flexShrink: 0,
          fontSize,
          fontWeight: 700,
          height: width,
          maxHeight: width,
          maxWidth: width,
          width,
        }}
      />
    );

  return (
    <img
      alt={`${user.vorname} ${user.nachname}`}
      height={height}
      src={user.avatar}
      style={{
        borderRadius: '200%',
        maxHeight: width,
        maxWidth: width,
      }}
      width={width}
    />
  );
}
