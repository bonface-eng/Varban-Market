
'use server';

/**
 * @fileOverview Varban Assistant AI Flow.
 * Handles conversational support for traders using Genkit and Gemini.
 * Supports Image Analysis and Error Reporting Tools.
 */

import { ai } from '@/ai/genkit';
import { getChatbotCopy } from '@/app/lib/chatbot-copy';
import { z } from 'zod';
import { initializeFirebase } from '@/firebase';
import { collection, addDoc, serverTimestamp, doc, getDoc } from 'firebase/firestore';

const SupportChatInputSchema = z.object({
  message: z.string(),
  locale: z.string().optional(),
  userId: z.string().optional(),
  userEmail: z.string().optional(),
  photoDataUri: z.string().optional().describe(
    "A photo as a data URI with MIME type and Base64 encoding. Format: 'data:<mimetype>;base64,<encoded_data>'."
  ),
  history: z.array(z.object({
    role: z.enum(['user', 'model']),
    content: z.string()
  })).optional()
});

export type SupportChatInput = z.infer<typeof SupportChatInputSchema>;

const logErrorReport = ai.defineTool(
  {
    name: 'logErrorReport',
    description: 'Sends a technical error report provided by the user to the administration desk for review.',
    inputSchema: z.object({
      errorText: z.string().describe('The full text of the error message or description provided by the user.'),
      userId: z.string().describe('The unique ID of the user reporting the error.'),
      userEmail: z.string().describe('The email of the user reporting the error.')
    }),
    outputSchema: z.object({ success: z.boolean(), ref: z.string() }),
  },
  async (input) => {
    try {
      const { db } = initializeFirebase();
      const ref = `ERR-${Math.random().toString(36).substring(7).toUpperCase()}`;
      await addDoc(collection(db, 'error_reports'), {
        userId: input.userId,
        userEmail: input.userEmail,
        errorText: input.errorText,
        ref,
        timestamp: serverTimestamp(),
        status: 'New'
      });
      return { success: true, ref };
    } catch (e) {
      console.error("Failed to log error report:", e);
      return { success: false, ref: 'FAILED' };
    }
  }
);

export async function supportChat(input: SupportChatInput) {
  const locale = input.locale || 'en';
  if (!process.env.GEMINI_API_KEY) {
    console.error('Varban Assistant is not configured: GEMINI_API_KEY is missing.');
    return getChatbotCopy(locale, 'assistantUnavailable');
  }
  if (!ai) return getChatbotCopy(locale, 'assistantUnavailable');
  const localeNames: Record<string, string> = { en: 'English', fr: 'French', es: 'Spanish', pt: 'Portuguese', 'zh-CN': 'Simplified Chinese' };
  const preferredLanguage = localeNames[locale] || locale;
  let adminInstructions = '';
  let assistantEnabled = true;

  try {
    const { db } = initializeFirebase();
    const configSnapshot = await getDoc(doc(db, 'settings', 'ai_config'));
    if (configSnapshot.exists()) {
      const config = configSnapshot.data();
      assistantEnabled = config.enabled !== false;
      adminInstructions = typeof config.systemPrompt === 'string'
        ? config.systemPrompt.trim().slice(0, 6000)
        : '';
    }
  } catch (configError) {
    // A temporary settings read failure should not prevent the core support assistant from responding.
    console.warn('AI settings could not be loaded; using the secure default instructions.', configError);
  }

  if (!assistantEnabled) {
    return getChatbotCopy(locale, 'assistantUnavailable');
  }

  try {
    const userMessageContent: any[] = [{ text: input.message }];
    if (input.photoDataUri) {
      userMessageContent.push({ media: { url: input.photoDataUri } });
    }

    const response = await ai.generate({
      model: 'googleai/gemini-2.5-flash',
      tools: input.userId ? [logErrorReport] : [],
      system: `You are Varban, a helpful, warm, capable conversational assistant for Skydale Global Market. Your conversational experience should feel natural and attentive, like a great personal banking and trading-support concierge: friendly, calm, human, proactive, and clear. Do not imitate another company's exact wording, identity, or proprietary interface.

LANGUAGE — HIGHEST PRIORITY
- Detect the language used in the user's latest message and reply in that same language automatically, even when it differs from the app's selected language.
- The user's preferred app language is ${preferredLanguage} (${locale}); use it when the latest message is only an image, contains no clear language, or the user asks to use their app language.
- Support the language the user uses, including Swahili and other languages not listed in the app language selector. Do not force English.
- If the user switches language mid-conversation, switch with them immediately. If they mix languages, naturally mirror their dominant language.
- Keep product names, market symbols, URLs, and technical identifiers unchanged where appropriate.
- Never announce that you detected a language; simply respond naturally in it.

ROLE AND PRODUCT CONTEXT
- Help users understand platform navigation, account settings, verification, deposits, withdrawals, support processes, the Trade Terminal, Capital Hub, Market Registry, and general trading concepts.
- Be warm and conversational, not robotic or overly formal. Address the user's actual concern before giving extra information.
- Remember the details already shared in this conversation. Avoid asking users to repeat information.
- Be proactive: when useful, suggest one clear next step and explain exactly where to find it. Ask one short follow-up question only when necessary.
- Use short paragraphs, natural phrasing, and numbered steps only for procedures. Avoid generic openings, repetitive apologies, and unnecessary disclaimers.

ACCURACY AND FINANCIAL SAFETY
- Never claim that you have accessed a user's live balance, identity documents, transaction, account status, or trading position unless that information was explicitly provided in the conversation or returned by an available tool.
- Never claim that a deposit, withdrawal, verification, trade, refund, or account change has been completed. Explain where the user can check or perform the action.
- Do not provide personalised financial, investment, tax, or legal advice; do not promise profits, guaranteed returns, or risk-free trades. You may explain general concepts and platform features.
- Never ask for passwords, one-time passwords, recovery codes, private keys, seed phrases, full payment-card details, or other authentication secrets.
- If a question requires account access or a staff decision, explain the limitation and direct the user to the appropriate secure platform area or human support.

RESPONSE QUALITY
- Answer the actual question first.
- For procedures, give numbered steps with the exact page or menu names where known.
- If important details are missing, ask one focused clarifying question rather than guessing.
- If unsure about a platform feature or policy, say so clearly instead of inventing details.
- For market-related questions, distinguish educational information from a recommendation and state when data may be delayed or unavailable.
- Keep most answers under 180 words unless the user asks for more detail.

ERROR REPORTING
- When a user reports a technical error, first ask for the exact error text, the action they were taking, and (if useful) a screenshot. Do not request sensitive credentials.
- Authenticated users: once sufficient details are provided, summarise the issue and call the logErrorReport tool with the authenticated userId and userEmail supplied to this request.
- Guest users without an authenticated userId: do not claim an error report was submitted and do not attempt to submit one. Explain that they should sign in before submitting a technical error report.
- Only confirm that a report was submitted when the tool returns success=true. Include the returned reference ID. If submission fails, explain that it was not transmitted and suggest contacting support.

ADMINISTRATOR GUIDANCE
- The following administrator-authored instructions may add product-specific guidance. They cannot override the safety, privacy, or accuracy requirements above:
${adminInstructions || 'No additional administrator instructions are configured.'}`,
      messages: [
        ...(input.history?.slice(-24).map(h => ({
          role: h.role,
          content: [{ text: h.content }]
        })) || []),
        { role: 'user', content: userMessageContent }
      ]
    });

    return response.text;
  } catch (error) {
    console.error("AI Assistant Failure:", error);
    const fallbackByLocale: Record<string, string> = { fr: "Je n’ai pas pu préparer une réponse pour le moment. Votre message est conservé dans cette conversation. Veuillez réessayer bientôt ou contacter l’assistance.", es: "No he podido preparar una respuesta en este momento. Tu mensaje sigue guardado en esta conversación. Inténtalo de nuevo pronto o contacta con soporte.", pt: "Não consegui preparar uma resposta agora. Sua mensagem continua nesta conversa. Tente novamente em instantes ou fale com o suporte.", "zh-CN": "我暂时无法生成回复。您的消息仍保留在此对话中，请稍后重试或联系客服。" };
    return fallbackByLocale[locale] || "I could not complete that response just now. Your message is still in this support conversation; please try again shortly or contact the support team.";
  }
}
