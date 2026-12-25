export type GreetingFrequency = 'off' | 'daily' | 'twice_daily' | 'weekly';

export interface GreetingPreferences {
  notifications_enabled: boolean;
  greeting_frequency: GreetingFrequency;
  morning_greeting_enabled: boolean;
  night_greeting_enabled: boolean;
  daily_checkin_enabled: boolean;
  love_notes_enabled: boolean;
  birthday_reminders_enabled: boolean;
  birthday_date: string | null;
  activity_notifications_enabled: boolean;
  new_message_notifications_enabled: boolean;
  sound_notifications_enabled: boolean;
}

export const DEFAULT_GREETING_PREFS: GreetingPreferences = {
  notifications_enabled: false,
  greeting_frequency: 'off',
  morning_greeting_enabled: true,
  night_greeting_enabled: true,
  daily_checkin_enabled: true,
  love_notes_enabled: true,
  birthday_reminders_enabled: true,
  birthday_date: null,
  activity_notifications_enabled: true,
  new_message_notifications_enabled: true,
  sound_notifications_enabled: true,
};

export interface PersonalizedGreeting {
  type: 'morning' | 'night' | 'checkin';
  label: string;
  message: string;
  loveNote: string;
  birthdayNote: string | null;
}

const LOVE_NOTES = [
  'You don’t have to carry the whole day alone. Pause, breathe softly, and give yourself credit for how far you’ve come.',
  'Little wins count just as much as big milestones. I’m always cheering for you in your little world. ❤️',
  'Hope today gives you at least one small moment that makes you smile without even trying.',
  'Even on quiet or tiring days, taking care of yourself is something worth being proud of.',
];

export function getNotificationPermissionState(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return await Notification.requestPermission();
}

export function getBirthdayReminder(birthdayDate: string | null): string | null {
  if (!birthdayDate) return null;
  const parsed = new Date(`${birthdayDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextBirthday = new Date(
    now.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  );

  if (nextBirthday < today) {
    nextBirthday = new Date(
      now.getFullYear() + 1,
      parsed.getMonth(),
      parsed.getDate()
    );
  }

  const diffDays = Math.round(
    (nextBirthday.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );

  if (diffDays === 0) {
    return 'Happy Birthday! 🎉 Wishing you the warmest, brightest day ahead!';
  }
  if (diffDays === 1) {
    return 'Your birthday is tomorrow! 🎂 Something sweet to look forward to.';
  }
  if (diffDays <= 14) {
    return `Birthday reminder: ${diffDays} days until your special day! ✨`;
  }
  return null;
}

export function buildPersonalizedGreeting(
  name: string,
  prefs: GreetingPreferences
): PersonalizedGreeting {
  const safeName = name.trim() || 'friend';
  const hour = new Date().getHours();
  const dayIndex = new Date().getDate() % LOVE_NOTES.length;

  let type: PersonalizedGreeting['type'] = 'checkin';
  let label = 'Daily Check-In';
  let message = `Hey ${safeName}! Taking a quiet pause — how is your day feeling so far?`;

  if (hour >= 5 && hour < 12 && prefs.morning_greeting_enabled) {
    type = 'morning';
    label = 'Good Morning';
    message = `Good morning, ${safeName}! ☀️ Hope your day starts gently and brings little reasons to smile.`;
  } else if ((hour >= 21 || hour < 5) && prefs.night_greeting_enabled) {
    type = 'night';
    label = 'Good Night';
    message = `Good night, ${safeName} 🌙 Set the day down softly and get some restful sleep.`;
  } else if (!prefs.daily_checkin_enabled) {
    message = `Welcome back, ${safeName}! Whenever you want to talk, your little world is right here.`;
  }

  return {
    type,
    label,
    message,
    loveNote: LOVE_NOTES[dayIndex],
    birthdayNote: prefs.birthday_reminders_enabled
      ? getBirthdayReminder(prefs.birthday_date)
      : null,
  };
}
