import { Platform } from 'react-native';
import { answerFromNotification, isExpoGo } from './gateTripwireService';

const GATE_ANSWER_TASK = 'NAHOM_GATE_ANSWER';

// Android starts the app without a screen when a notification button is pressed while it is closed.
// The task has to exist as soon as the bundle loads, so this file is imported from index.js.
// iPhones do not need it: they start the app itself, and usePushNotifications finds the press.
if (Platform.OS === 'android' && !isExpoGo) {
  try {
    const TaskManager = require('expo-task-manager');
    const Notifications = require('expo-notifications');
    TaskManager.defineTask(GATE_ANSWER_TASK, async ({ data }: any) => {
      await answerFromNotification(data);
    });
    Notifications.registerTaskAsync(GATE_ANSWER_TASK).catch((error: unknown) => {
      console.warn('[GateTripwire] Could not register the background task:', error);
    });
  } catch (error) {
    // A build from before the task manager was added.
    console.warn('[GateTripwire] Background answers are not available:', error);
  }
}
