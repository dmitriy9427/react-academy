import { createContext, useContext } from 'react';

export const LessonContext = createContext<string>('');

export const useLessonId = () => useContext(LessonContext);
