export type ChatbotLocale = 'en' | 'fr' | 'es' | 'pt' | 'zh-CN';

const COPY = {
  en: {
    launch: 'Chat with Varban', close: 'Close', expand: 'Expand', compact: 'Compact view', closeChat: 'Close chat',
    statusAi: 'AI assistant', statusHuman: 'Support team', secureTitle: 'Secure support session',
    secureDescription: 'Ask about your account, deposits, withdrawals, platform features or trading tools. Never share your password or one-time codes.',
    signInTitle: 'Sign in to start a conversation', signInDescription: 'Your support history is securely linked to your account.',
    loading: 'Loading your conversation…', welcome: 'Welcome back', welcomeDescription: 'Your private support conversation is ready. Choose a topic or type your question below.',
    topicVerification: 'Account verification', topicPayments: 'Deposits and withdrawals', topicTrading: 'Trading platform help',
    thinking: 'Varban is thinking…', humanNotice: 'Your message has been sent to the support team. A team member will reply here.',
    humanTakeover: 'A support team member has taken over this conversation. Your messages will be added to this same support thread.',
    write: 'Write your message…', attach: 'Attach image', imageLimit: 'Up to 5 MB', imageReady: 'Image ready to send', remove: 'Remove',
    sending: 'Sending…', send: 'Send message', private: 'Private support conversation', noSecrets: 'Do not share passwords or OTPs',
    imageAttachment: 'Image attachment', analyzeImage: 'Please analyze the image I attached.', imageOnly: 'Image attached',
    invalidImage: 'Please select an image file.', largeImage: 'The image must be 5 MB or smaller.', imageRead: 'The image could not be read. Please try another file.',
    savedReplyFailed: 'Your message was saved, but the assistant could not reply. Please try again shortly or contact support.', sendFailed: 'Your message could not be sent. Check your connection and try again.',
    assistantUnavailable: 'The automated assistant is temporarily unavailable. Please leave a message for our support team and they will follow up in this conversation.',
  },
  fr: {
    launch: 'Discuter avec Varban', close: 'Fermer', expand: 'Agrandir', compact: 'Vue réduite', closeChat: 'Fermer la discussion',
    statusAi: 'Assistant IA', statusHuman: 'Équipe d’assistance', secureTitle: 'Session d’assistance sécurisée',
    secureDescription: 'Posez vos questions sur votre compte, les dépôts, les retraits, la plateforme ou les outils de trading. Ne partagez jamais votre mot de passe ni vos codes à usage unique.',
    signInTitle: 'Connectez-vous pour démarrer une discussion', signInDescription: 'Votre historique d’assistance est associé en toute sécurité à votre compte.',
    loading: 'Chargement de votre discussion…', welcome: 'Bon retour', welcomeDescription: 'Votre conversation privée est prête. Choisissez un sujet ou écrivez votre question ci-dessous.',
    topicVerification: 'Vérification du compte', topicPayments: 'Dépôts et retraits', topicTrading: 'Aide à la plateforme de trading',
    thinking: 'Varban réfléchit…', humanNotice: 'Votre message a été envoyé à notre équipe. Un membre de l’équipe vous répondra ici.',
    humanTakeover: 'Un membre de notre équipe a repris cette conversation. Vos messages resteront dans ce même fil.',
    write: 'Écrivez votre message…', attach: 'Joindre une image', imageLimit: '5 Mo maximum', imageReady: 'Image prête à envoyer', remove: 'Retirer',
    sending: 'Envoi…', send: 'Envoyer le message', private: 'Conversation privée avec l’assistance', noSecrets: 'Ne partagez pas de mot de passe ni de code à usage unique',
    imageAttachment: 'Image jointe', analyzeImage: 'Veuillez analyser l’image jointe.', imageOnly: 'Image jointe',
    invalidImage: 'Veuillez sélectionner une image.', largeImage: 'L’image doit faire 5 Mo maximum.', imageRead: 'Impossible de lire cette image. Veuillez en choisir une autre.',
    savedReplyFailed: 'Votre message a été enregistré, mais l’assistant n’a pas pu répondre. Réessayez bientôt ou contactez l’assistance.', sendFailed: 'Votre message n’a pas pu être envoyé. Vérifiez votre connexion et réessayez.',
    assistantUnavailable: 'L’assistant automatique est temporairement indisponible. Laissez un message à notre équipe, qui vous répondra dans cette conversation.',
  },
  es: {
    launch: 'Hablar con Varban', close: 'Cerrar', expand: 'Ampliar', compact: 'Vista compacta', closeChat: 'Cerrar chat',
    statusAi: 'Asistente de IA', statusHuman: 'Equipo de soporte', secureTitle: 'Sesión de soporte segura',
    secureDescription: 'Pregunta sobre tu cuenta, depósitos, retiros, funciones de la plataforma o herramientas de trading. Nunca compartas tu contraseña ni códigos de un solo uso.',
    signInTitle: 'Inicia sesión para comenzar una conversación', signInDescription: 'Tu historial de soporte está vinculado de forma segura a tu cuenta.',
    loading: 'Cargando tu conversación…', welcome: 'Te damos la bienvenida', welcomeDescription: 'Tu conversación privada está lista. Elige un tema o escribe tu pregunta.',
    topicVerification: 'Verificación de cuenta', topicPayments: 'Depósitos y retiros', topicTrading: 'Ayuda con la plataforma de trading',
    thinking: 'Varban está pensando…', humanNotice: 'Tu mensaje se ha enviado al equipo de soporte. Una persona del equipo te responderá aquí.',
    humanTakeover: 'Un miembro del equipo de soporte se ha hecho cargo de esta conversación. Tus mensajes seguirán en este mismo hilo.',
    write: 'Escribe tu mensaje…', attach: 'Adjuntar imagen', imageLimit: 'Hasta 5 MB', imageReady: 'Imagen lista para enviar', remove: 'Quitar',
    sending: 'Enviando…', send: 'Enviar mensaje', private: 'Conversación privada de soporte', noSecrets: 'No compartas contraseñas ni códigos OTP',
    imageAttachment: 'Imagen adjunta', analyzeImage: 'Analiza la imagen que he adjuntado, por favor.', imageOnly: 'Imagen adjunta',
    invalidImage: 'Selecciona un archivo de imagen.', largeImage: 'La imagen debe ocupar 5 MB o menos.', imageRead: 'No se pudo leer la imagen. Prueba con otra.',
    savedReplyFailed: 'Tu mensaje se guardó, pero el asistente no pudo responder. Inténtalo de nuevo en breve o contacta con soporte.', sendFailed: 'No se pudo enviar tu mensaje. Comprueba tu conexión e inténtalo de nuevo.',
    assistantUnavailable: 'El asistente automático no está disponible temporalmente. Deja un mensaje y nuestro equipo continuará esta conversación.',
  },
  pt: {
    launch: 'Conversar com a Varban', close: 'Fechar', expand: 'Expandir', compact: 'Visualização compacta', closeChat: 'Fechar conversa',
    statusAi: 'Assistente de IA', statusHuman: 'Equipe de suporte', secureTitle: 'Sessão de suporte segura',
    secureDescription: 'Pergunte sobre sua conta, depósitos, saques, recursos da plataforma ou ferramentas de negociação. Nunca compartilhe sua senha ou códigos de uso único.',
    signInTitle: 'Entre para iniciar uma conversa', signInDescription: 'Seu histórico de suporte está vinculado com segurança à sua conta.',
    loading: 'Carregando sua conversa…', welcome: 'Bem-vindo de volta', welcomeDescription: 'Sua conversa privada está pronta. Escolha um assunto ou digite sua pergunta.',
    topicVerification: 'Verificação da conta', topicPayments: 'Depósitos e saques', topicTrading: 'Ajuda com a plataforma de negociação',
    thinking: 'A Varban está pensando…', humanNotice: 'Sua mensagem foi enviada à equipe de suporte. Alguém da equipe responderá aqui.',
    humanTakeover: 'Uma pessoa da equipe de suporte assumiu esta conversa. Suas mensagens continuarão neste mesmo histórico.',
    write: 'Escreva sua mensagem…', attach: 'Anexar imagem', imageLimit: 'Até 5 MB', imageReady: 'Imagem pronta para envio', remove: 'Remover',
    sending: 'Enviando…', send: 'Enviar mensagem', private: 'Conversa privada com o suporte', noSecrets: 'Não compartilhe senhas ou códigos OTP',
    imageAttachment: 'Imagem anexada', analyzeImage: 'Por favor, analise a imagem que anexei.', imageOnly: 'Imagem anexada',
    invalidImage: 'Selecione um arquivo de imagem.', largeImage: 'A imagem deve ter no máximo 5 MB.', imageRead: 'Não foi possível ler a imagem. Tente outra.',
    savedReplyFailed: 'Sua mensagem foi salva, mas o assistente não conseguiu responder. Tente novamente em instantes ou fale com o suporte.', sendFailed: 'Não foi possível enviar sua mensagem. Verifique a conexão e tente novamente.',
    assistantUnavailable: 'O assistente automático está temporariamente indisponível. Deixe uma mensagem e nossa equipe continuará esta conversa.',
  },
  'zh-CN': {
    launch: '联系 Varban', close: '关闭', expand: '展开', compact: '紧凑视图', closeChat: '关闭聊天',
    statusAi: 'AI 助手', statusHuman: '客服团队', secureTitle: '安全客服会话',
    secureDescription: '您可以询问账户、存款、提款、平台功能或交易工具。请勿分享密码或一次性验证码。',
    signInTitle: '登录后开始对话', signInDescription: '您的客服记录会安全地关联到您的账户。',
    loading: '正在加载对话…', welcome: '欢迎回来', welcomeDescription: '您的私人客服对话已准备就绪。请选择主题或在下方输入问题。',
    topicVerification: '账户验证', topicPayments: '存款与提款', topicTrading: '交易平台帮助',
    thinking: 'Varban 正在思考…', humanNotice: '您的消息已发送给客服团队，团队成员会在这里回复您。',
    humanTakeover: '客服人员已接管此对话。您的消息仍会保留在当前会话中。',
    write: '输入您的消息…', attach: '添加图片', imageLimit: '最多 5 MB', imageReady: '图片已准备好发送', remove: '移除',
    sending: '正在发送…', send: '发送消息', private: '私人客服对话', noSecrets: '请勿分享密码或一次性验证码',
    imageAttachment: '图片附件', analyzeImage: '请分析我附上的图片。', imageOnly: '已附加图片',
    invalidImage: '请选择图片文件。', largeImage: '图片大小不能超过 5 MB。', imageRead: '无法读取图片，请尝试其他图片。',
    savedReplyFailed: '您的消息已保存，但助手暂时无法回复。请稍后重试或联系客服。', sendFailed: '无法发送消息。请检查网络连接后重试。',
    assistantUnavailable: '自动助手暂时不可用。请留言，客服团队会在此对话中跟进。',
  },
} as const;

export type ChatbotCopyKey = keyof typeof COPY.en;
const reportedMissingChatbotCopy = new Set<string>();

export function getChatbotCopy(locale: string | undefined, key: ChatbotCopyKey): string {
  const normalized = locale === 'zh' ? 'zh-CN' : locale;
  const dictionary = normalized && normalized in COPY ? COPY[normalized as ChatbotLocale] : COPY.en;
  const translated = dictionary[key];
  if (!translated && normalized && normalized !== 'en' && !reportedMissingChatbotCopy.has(`${normalized}:${key}`)) {
    reportedMissingChatbotCopy.add(`${normalized}:${key}`);
    if (process.env.NODE_ENV !== 'production') console.warn(`[i18n] Missing ${normalized} chatbot copy: "${key}"; English fallback is being shown.`);
  }
  return translated || COPY.en[key];
}
