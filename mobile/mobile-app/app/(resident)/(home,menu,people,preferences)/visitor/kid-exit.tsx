import React from 'react';
import { Redirect } from 'expo-router';

// Kid exit approval has no server feature yet, so old links go to the visitor home instead of a placeholder.
export default function KidExitScreen() {
  return <Redirect href={'/(resident)/visitor' as any} />;
}
