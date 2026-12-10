import React from 'react';
import { AnimalSpecies, WeaponType } from '../game/types';

export interface AnimalArchiveMeta {
  code: string;
  colorway: string;
  swatches: [string, string, string, string];
}

export const ANIMAL_ARCHIVE_META: Record<AnimalSpecies, AnimalArchiveMeta> = {
  corgi: {
    code: 'MẪU 01',
    colorway: 'CAM / KEM',
    swatches: ['#F59E0B', '#D07A3A', '#F6F6F6', '#B13A2E'],
  },
  cat: {
    code: 'MẪU 02',
    colorway: 'KEM / HỒNG PHẤN',
    swatches: ['#FDE68A', '#F472B6', '#F6F6F6', '#6B4D8E'],
  },
  duck: {
    code: 'MẪU 03',
    colorway: 'VÀNG / ĐẤT NUNG',
    swatches: ['#FACC15', '#EA580C', '#56734D', '#D07A3A'],
  },
  dino: {
    code: 'MẪU 04',
    colorway: 'XANH RỪNG / BẠC HÀ',
    swatches: ['#34D399', '#56734D', '#D1FAE5', '#4A6B8A'],
  },
  shark: {
    code: 'MẪU 05',
    colorway: 'XANH THÉP / ĐẠI DƯƠNG',
    swatches: ['#38BDF8', '#4A6B8A', '#F0F9FF', '#0D0D0D'],
  },
  panda: {
    code: 'MẪU 06',
    colorway: 'TRẮNG GIẤY / MỰC ĐEN',
    swatches: ['#F6F6F6', '#0D0D0D', '#56734D', '#B13A2E'],
  },
};

/**
 * Fine one-line architectural ink silhouettes (matching Sneaker Box Archive contour art)
 */
export const AnimalSilhouette: React.FC<{
  species: AnimalSpecies;
  className?: string;
}> = ({ species, className = 'w-10 h-10' }) => {
  switch (species) {
    case 'corgi':
      return (
        <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M15 20L12 7L23 15C27 14 37 14 41 15L52 7L49 20C53 24 54 31 50 37C46 42 38 43 32 43C26 43 18 42 14 37C10 31 11 24 15 20Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M17 16L15 11L21 15M47 16L49 11L43 15"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M22 33C25 29 39 29 42 33"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="24" cy="25" r="1.7" fill="currentColor" />
          <circle cx="40" cy="25" r="1.7" fill="currentColor" />
          <path
            d="M30 30H34L32 33L30 30ZM32 33V36M29 36C30.5 37.5 33.5 37.5 35 36"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'cat':
      return (
        <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 19L16 8L26 15C30 14 34 14 38 15L48 8L48 19C52 24 52 33 47 38C42 42 22 42 17 38C12 33 12 24 16 19Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 28L17 29M9 33L17 32M56 28L47 29M55 33L47 32"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="24" cy="26" r="1.8" fill="currentColor" />
          <circle cx="40" cy="26" r="1.8" fill="currentColor" />
          <path
            d="M30 31L32 33L34 31M28 34C29.5 36 31.5 35.5 32 33.5C32.5 35.5 34.5 36 36 34"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'duck':
      return (
        <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M27 12C28 8 34 8 36 12C44 13 49 19 49 28C49 37 42 42 32 42C22 42 15 37 15 28C15 19 20 13 27 12Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M22 30C22 27.5 26 26.5 32 26.5C38 26.5 42 27.5 42 30C42 33 38 35.5 32 35.5C26 35.5 22 33 22 30Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path d="M24 31H40" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="24" cy="22" r="1.7" fill="currentColor" />
          <circle cx="40" cy="22" r="1.7" fill="currentColor" />
          <path d="M21 19L26 20.5M43 19L38 20.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'dino':
      return (
        <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 34C14 25 18 14 28 13C35 12 43 14 49 18C52 20 53 24 51 28L41 29L48 33C45 39 36 42 26 41C19 40 17 37 16 34Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M21 15L17 10L24 12M28 12L27 7L32 11M35 12L36 8L40 13"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="38" cy="21" r="1.8" fill="currentColor" />
          <path d="M44 29V32M47 28.5V31" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'shark':
      return (
        <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 31C14 19 23 14 33 14L38 7L40 15C48 17 53 23 53 31C53 38 45 41 33 41C21 41 12 38 12 31Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M19 33L23 30L27 33L31 30L35 33L39 30L43 33"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="23" r="1.7" fill="currentColor" />
          <circle cx="41" cy="23" r="1.7" fill="currentColor" />
          <path d="M16 27H19M15 30H18" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'panda':
      return (
        <svg viewBox="0 0 64 48" fill="none" className={className} aria-hidden="true">
          <circle cx="19" cy="14" r="5.5" stroke="currentColor" strokeWidth="2" />
          <circle cx="45" cy="14" r="5.5" stroke="currentColor" strokeWidth="2" />
          <path
            d="M15 26C15 17 22 13 32 13C42 13 49 17 49 26C49 36 42 42 32 42C22 42 15 36 15 26Z"
            stroke="currentColor"
            strokeWidth="2"
          />
          <ellipse cx="24" cy="26" rx="4.2" ry="5" transform="rotate(-14 24 26)" stroke="currentColor" strokeWidth="1.7" />
          <ellipse cx="40" cy="26" rx="4.2" ry="5" transform="rotate(14 40 26)" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="24.5" cy="25.5" r="1.4" fill="currentColor" />
          <circle cx="39.5" cy="25.5" r="1.4" fill="currentColor" />
          <path
            d="M30 32H34L32 34.5L30 32ZM29 36.5C30.5 38 33.5 38 35 36.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
};

export const WeaponGlyph: React.FC<{ type: WeaponType; className?: string }> = ({
  type,
  className = 'w-4 h-4',
}) => {
  switch (type) {
    case 'pan':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="9.5" cy="11.5" r="6" stroke="currentColor" strokeWidth="2" />
          <path d="M14.5 15.5L21 20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'freeze_gun':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3V21M3 12H21M5.6 5.6L18.4 18.4M18.4 5.6L5.6 18.4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bomb':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <circle cx="11" cy="14" r="6.5" stroke="currentColor" strokeWidth="2" />
          <path d="M15 8.5L17.5 6C19 4.5 20.5 5.5 21 6.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'bat':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 19L17 5L19.5 7.5L7.5 20.5L5 19Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case 'banana':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M5 16C8 19 16 17 19 8C17 12 11 14 5 16Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
  }
};
