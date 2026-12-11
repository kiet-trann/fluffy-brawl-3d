import React from 'react';
import { AnimalSpecies, WeaponType } from '../game/types';

export interface AnimalTheme {
  accent: string;
  deep: string;
  soft: string;
  glow: string;
  badgeText: string;
  colorway: string;
}

export const ANIMAL_THEME: Record<AnimalSpecies, AnimalTheme> = {
  corgi: {
    accent: '#F59E0B',
    deep: '#EA580C',
    soft: '#FFF7ED',
    glow: 'rgba(245, 158, 11, 0.36)',
    badgeText: '#9A3412',
    colorway: 'Cam Vàng • Kem',
  },
  cat: {
    accent: '#F472B6',
    deep: '#DB2777',
    soft: '#FDF2F8',
    glow: 'rgba(244, 114, 182, 0.36)',
    badgeText: '#9D174D',
    colorway: 'Kem Phấn • Hoa Anh Đào',
  },
  duck: {
    accent: '#EAB308',
    deep: '#CA8A04',
    soft: '#FEFCE8',
    glow: 'rgba(234, 179, 8, 0.36)',
    badgeText: '#854D0E',
    colorway: 'Nắng Vàng • Cam San Hô',
  },
  dino: {
    accent: '#10B981',
    deep: '#059669',
    soft: '#ECFDF5',
    glow: 'rgba(16, 185, 129, 0.36)',
    badgeText: '#065F46',
    colorway: 'Ngọc Bích • Bạc Hà',
  },
  shark: {
    accent: '#0EA5E9',
    deep: '#0284C7',
    soft: '#F0F9FF',
    glow: 'rgba(14, 165, 233, 0.36)',
    badgeText: '#075985',
    colorway: 'Đại Dương • Băng Xanh',
  },
  panda: {
    accent: '#22C55E',
    deep: '#15803D',
    soft: '#F0FDF4',
    glow: 'rgba(34, 197, 94, 0.34)',
    badgeText: '#166534',
    colorway: 'Trúc Xanh • Gấu Tuyết',
  },
};

/**
 * Colorful glossy Pixar/toy-sticker mascot portraits for all 6 plushie fighters.
 */
export const AnimalPortrait: React.FC<{
  species: AnimalSpecies;
  className?: string;
}> = ({ species, className = 'w-12 h-12' }) => {
  switch (species) {
    case 'corgi':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Outer big pointy ears */}
          <path
            d="M14 27L10 9L26 18Z"
            fill="#F59E0B"
            stroke="#78350F"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M15 24L13.5 14L22.5 19.5Z" fill="#FDBA74" />
          <path
            d="M50 27L54 9L38 18Z"
            fill="#F59E0B"
            stroke="#78350F"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M49 24L50.5 14L41.5 19.5Z" fill="#FDBA74" />
          {/* Chubby plushie head */}
          <ellipse
            cx="32"
            cy="37"
            rx="21"
            ry="18.5"
            fill="#F59E0B"
            stroke="#78350F"
            strokeWidth="2.4"
          />
          {/* Gloss highlight on forehead */}
          <ellipse cx="25" cy="24" rx="7" ry="3.2" fill="#FDE68A" opacity="0.55" />
          {/* Cream muzzle & forehead blaze */}
          <path
            d="M32 23C34.5 23 35.5 31 39 33C44 35.5 47 41 44.5 47C41.5 53 36.5 55 32 55C27.5 55 22.5 53 19.5 47C17 41 20 35.5 25 33C28.5 31 29.5 23 32 23Z"
            fill="#FFFBEB"
          />
          {/* Rosy cheeks */}
          <ellipse cx="19.5" cy="41.5" rx="3.8" ry="2.3" fill="#FB7185" opacity="0.55" />
          <ellipse cx="44.5" cy="41.5" rx="3.8" ry="2.3" fill="#FB7185" opacity="0.55" />
          {/* Sparkling button eyes */}
          <circle cx="23.5" cy="35" r="3.4" fill="#1E293B" />
          <circle cx="22.3" cy="33.7" r="1.3" fill="#FFFFFF" />
          <circle cx="40.5" cy="35" r="3.4" fill="#1E293B" />
          <circle cx="39.3" cy="33.7" r="1.3" fill="#FFFFFF" />
          {/* Cute nose & happy tongue */}
          <ellipse cx="32" cy="40.5" rx="3.4" ry="2.4" fill="#1E293B" />
          <ellipse cx="31.2" cy="39.8" rx="1.1" ry="0.7" fill="#FFFFFF" opacity="0.7" />
          <path
            d="M27.5 44.5C29 47 31 46.5 32 44.5C33 46.5 35 47 36.5 44.5"
            stroke="#78350F"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M29.8 46C29.8 49 34.2 49 34.2 46Z" fill="#FB7185" />
        </svg>
      );

    case 'cat':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Ears */}
          <path
            d="M14 27L13 10L27 19Z"
            fill="#FEF3C7"
            stroke="#831843"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M16.5 24L16 14.5L23.5 19.5Z" fill="#F9A8D4" />
          <path
            d="M50 27L51 10L37 19Z"
            fill="#FEF3C7"
            stroke="#831843"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M47.5 24L48 14.5L40.5 19.5Z" fill="#F9A8D4" />
          {/* Soft cream head */}
          <ellipse
            cx="32"
            cy="37.5"
            rx="21"
            ry="18"
            fill="#FFFBEB"
            stroke="#831843"
            strokeWidth="2.4"
          />
          {/* Caramel forehead stripes */}
          <path
            d="M28 21.5L29 27M32 20.5V27.5M36 21.5L35 27"
            stroke="#F59E0B"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          {/* Blush cheeks */}
          <ellipse cx="18.5" cy="41.5" rx="4.2" ry="2.5" fill="#F472B6" opacity="0.55" />
          <ellipse cx="45.5" cy="41.5" rx="4.2" ry="2.5" fill="#F472B6" opacity="0.55" />
          {/* Cute whiskers */}
          <path
            d="M8.5 38L16 39M9.5 43.5L16.5 42.5M55.5 38L48 39M54.5 43.5L47.5 42.5"
            stroke="#9D174D"
            strokeWidth="2"
            strokeLinecap="round"
          />
          {/* Glossy eyes */}
          <circle cx="23.5" cy="36" r="3.6" fill="#1E293B" />
          <circle cx="22.2" cy="34.6" r="1.4" fill="#FFFFFF" />
          <circle cx="40.5" cy="36" r="3.6" fill="#1E293B" />
          <circle cx="39.2" cy="34.6" r="1.4" fill="#FFFFFF" />
          {/* Pink triangle nose & ':3' mouth */}
          <path d="M29.5 40.5H34.5L32 43.2Z" fill="#F472B6" />
          <path
            d="M27.5 45.2C29 47.6 31.2 47 32 45C32.8 47 35 47.6 36.5 45.2"
            stroke="#831843"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'duck':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Little fluffy tuft on top */}
          <path
            d="M29 17C27 10 34 8 35 15C38 11 42 14 38 19"
            fill="#FDE047"
            stroke="#854D0E"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Round sunny head */}
          <circle
            cx="32"
            cy="36"
            r="20.5"
            fill="#FACC15"
            stroke="#854D0E"
            strokeWidth="2.4"
          />
          {/* Specular sunshine highlight */}
          <ellipse cx="24" cy="24" rx="7" ry="3.5" fill="#FEF9C3" opacity="0.7" />
          {/* Blush */}
          <ellipse cx="17.5" cy="38.5" rx="3.8" ry="2.2" fill="#FB923C" opacity="0.55" />
          <ellipse cx="46.5" cy="38.5" rx="3.8" ry="2.2" fill="#FB923C" opacity="0.55" />
          {/* Determined cute eyebrows & eyes */}
          <circle cx="23.5" cy="32.5" r="3.4" fill="#1E293B" />
          <circle cx="22.3" cy="31.2" r="1.3" fill="#FFFFFF" />
          <circle cx="40.5" cy="32.5" r="3.4" fill="#1E293B" />
          <circle cx="39.3" cy="31.2" r="1.3" fill="#FFFFFF" />
          {/* Plump orange duck bill */}
          <path
            d="M21 41C21 37.5 25.5 36.5 32 36.5C38.5 36.5 43 37.5 43 41C43 45.2 38.5 48.2 32 48.2C25.5 48.2 21 45.2 21 41Z"
            fill="#F97316"
            stroke="#9A3412"
            strokeWidth="2.2"
          />
          <path
            d="M24 41.8C27 43.2 37 43.2 40 41.8"
            stroke="#9A3412"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'dino':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Playful golden crest spikes */}
          <path
            d="M21 19L19 10L27 16Z"
            fill="#FACC15"
            stroke="#065F46"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M29 16L32 7L36 16Z"
            fill="#FACC15"
            stroke="#065F46"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M38 17L45 10L44 20Z"
            fill="#FACC15"
            stroke="#065F46"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Plump emerald dino head */}
          <ellipse
            cx="32"
            cy="37"
            rx="21"
            ry="19"
            fill="#10B981"
            stroke="#065F46"
            strokeWidth="2.4"
          />
          {/* Mint belly/chin patch */}
          <path
            d="M17 44C21 40 43 40 47 44C44 51.5 38.5 55.5 32 55.5C25.5 55.5 20 51.5 17 44Z"
            fill="#A7F3D0"
          />
          <ellipse cx="24" cy="24" rx="7" ry="3.2" fill="#6EE7B7" opacity="0.55" />
          {/* Cute eyes */}
          <circle cx="23" cy="34" r="3.6" fill="#1E293B" />
          <circle cx="21.8" cy="32.6" r="1.4" fill="#FFFFFF" />
          <circle cx="41" cy="34" r="3.6" fill="#1E293B" />
          <circle cx="39.8" cy="32.6" r="1.4" fill="#FFFFFF" />
          {/* Blush */}
          <ellipse cx="17.5" cy="40" rx="3.4" ry="2" fill="#34D399" />
          <ellipse cx="46.5" cy="40" rx="3.4" ry="2" fill="#34D399" />
          {/* Friendly toothy grin */}
          <path
            d="M23 42.5C27 46 37 46 41 42.5"
            stroke="#065F46"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path d="M26.5 44.3L28 47.4L29.8 44.8Z" fill="#FFFFFF" stroke="#065F46" strokeWidth="1.2" />
          <path d="M37.5 44.3L36 47.4L34.2 44.8Z" fill="#FFFFFF" stroke="#065F46" strokeWidth="1.2" />
        </svg>
      );

    case 'shark':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Iconic dorsal fin */}
          <path
            d="M27 18C29 9 36 7 39 10C37 14 38 17 40 20Z"
            fill="#0284C7"
            stroke="#0C4A6E"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          {/* Side plushie fins */}
          <path
            d="M12 36L5 42L14 44Z"
            fill="#0EA5E9"
            stroke="#0C4A6E"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M52 36L59 42L50 44Z"
            fill="#0EA5E9"
            stroke="#0C4A6E"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          {/* Rounded ocean blue head */}
          <ellipse
            cx="32"
            cy="37"
            rx="21.5"
            ry="18.5"
            fill="#38BDF8"
            stroke="#0C4A6E"
            strokeWidth="2.4"
          />
          {/* Crisp white shark belly jaw */}
          <path
            d="M14 41C20 37 44 37 50 41C47.5 50 40.5 55 32 55C23.5 55 16.5 50 14 41Z"
            fill="#F8FAFC"
          />
          <ellipse cx="24" cy="24.5" rx="7" ry="3.2" fill="#BAE6FD" opacity="0.6" />
          {/* Eyes */}
          <circle cx="22.5" cy="33" r="3.4" fill="#0F172A" />
          <circle cx="21.3" cy="31.8" r="1.3" fill="#FFFFFF" />
          <circle cx="41.5" cy="33" r="3.4" fill="#0F172A" />
          <circle cx="40.3" cy="31.8" r="1.3" fill="#FFFFFF" />
          {/* Cheeky zig-zag plushie smile */}
          <path
            d="M21.5 42.5C25 48.5 39 48.5 42.5 42.5Z"
            fill="#FB7185"
            stroke="#0C4A6E"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M24 42.5L26.5 45.2L29 42.5L32 45.4L35 42.5L37.5 45.2L40 42.5"
            fill="#FFFFFF"
            stroke="#0C4A6E"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'panda':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
          {/* Round velvety black ears */}
          <circle cx="16.5" cy="18.5" r="7.5" fill="#1E293B" stroke="#0F172A" strokeWidth="2.2" />
          <circle cx="47.5" cy="18.5" r="7.5" fill="#1E293B" stroke="#0F172A" strokeWidth="2.2" />
          {/* Snow-white plushie head */}
          <ellipse
            cx="32"
            cy="37"
            rx="21"
            ry="18.5"
            fill="#FFFFFF"
            stroke="#0F172A"
            strokeWidth="2.4"
          />
          {/* Iconic dark eye patches */}
          <ellipse
            cx="22.5"
            cy="35.5"
            rx="6"
            ry="7"
            transform="rotate(-16 22.5 35.5)"
            fill="#1E293B"
          />
          <ellipse
            cx="41.5"
            cy="35.5"
            rx="6"
            ry="7"
            transform="rotate(16 41.5 35.5)"
            fill="#1E293B"
          />
          {/* Sparkling eyes */}
          <circle cx="23.2" cy="34.5" r="2.2" fill="#FFFFFF" />
          <circle cx="23.6" cy="34.8" r="1" fill="#0F172A" />
          <circle cx="40.8" cy="34.5" r="2.2" fill="#FFFFFF" />
          <circle cx="40.4" cy="34.8" r="1" fill="#0F172A" />
          {/* Cute pink blush */}
          <ellipse cx="17.5" cy="43.5" rx="3.4" ry="2" fill="#FB7185" opacity="0.55" />
          <ellipse cx="46.5" cy="43.5" rx="3.4" ry="2" fill="#FB7185" opacity="0.55" />
          {/* Nose & happy smile */}
          <ellipse cx="32" cy="41" rx="3.5" ry="2.4" fill="#1E293B" />
          <path
            d="M27.8 45.2C29.4 47.4 31.2 46.8 32 45C32.8 46.8 34.6 47.4 36.2 45.2"
            stroke="#0F172A"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </svg>
      );
  }
};

/** Alias kept for drop-in compatibility */
export const AnimalSilhouette = AnimalPortrait;

export const WeaponGlyph: React.FC<{ type: WeaponType; className?: string }> = ({
  type,
  className = 'w-4 h-4',
}) => {
  switch (type) {
    case 'pan':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="9.5" cy="11" r="6" fill="#475569" stroke="#0F172A" strokeWidth="2" />
          <circle cx="9.5" cy="11" r="3" fill="#94A3B8" />
          <path d="M14.5 15L21 20" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'freeze_gun':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 3V21M3 12H21M5.6 5.6L18.4 18.4M18.4 5.6L5.6 18.4"
            stroke="#0EA5E9"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="12" cy="12" r="3" fill="#E0F2FE" stroke="#0284C7" strokeWidth="1.6" />
        </svg>
      );
    case 'bomb':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="11" cy="14" r="6.5" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
          <circle cx="9" cy="12" r="1.8" fill="#64748B" />
          <path d="M15 8.5L18 5.5" stroke="#F59E0B" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="19.5" cy="4.5" r="2" fill="#EF4444" />
        </svg>
      );
    case 'bat':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 18.5L16.5 4.5L19.5 7.5L7.5 20L4.5 18.5Z"
            fill="#D97706"
            stroke="#78350F"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'banana':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M4.5 16C8 19.5 16.5 17.5 19.5 7.5C17 12 11 14 4.5 16Z"
            fill="#FACC15"
            stroke="#854D0E"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};
