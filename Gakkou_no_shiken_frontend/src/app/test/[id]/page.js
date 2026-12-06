'use client';

import React, { use } from 'react';
import OfficialCbtQuizEngine from '@/components/OfficialCbtQuizEngine';

export default function QuizPage({ params }) {
  const resolved = use(params);
  return <OfficialCbtQuizEngine testId={resolved?.id} />;
}
