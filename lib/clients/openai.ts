import OpenAI from 'openai';

import { env } from '@/lib/constants/env';

export const openai = new OpenAI({
  apiKey: env.OPENAI_API_KEY,
});
