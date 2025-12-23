import crypto from 'crypto';

export const generateInvitationCode = (): string => {
  // Generate a 6-digit numeric code for easy manual entry
  return Math.floor(100000 + Math.random() * 900000).toString();
};

export const generateShareLink = (invitationCode: string): string => {
  // Use Expo Go deep link format for development
  // For production, use: teammanagement://invite/${invitationCode}
  const expoProjectUrl = process.env.EXPO_PROJECT_URL || 'exp://192.168.100.87:8081';
  return `${expoProjectUrl}/--/invite/${invitationCode}`;
};

export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePhoneNumber = (phone: string): boolean => {
  // Simple phone validation - accepts various formats
  const phoneRegex = /^\+?[\d\s\-()]{10,}$/;
  return phoneRegex.test(phone);
};

