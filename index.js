require('dotenv').config();
const { Bot, Keyboard, InlineKeyboard, GrammyError, HttpError, session, InputFile } = require('grammy');
const bot = new Bot(process.env.BOT_API_KEY);
const { getRandomQuestion } = require('./utils');

const topics = {
    "JavaScript ⚙️": {
        topics: [
            { id: 1, text: "📝 Строки", callback_data: "topic_1" },
            { id: 2, text: "📦 Массивы", callback_data: "topic_2" },
            { id: 3, text: "📂 Объекты", callback_data: "topic_3" },
            { id: 4, text: "🔧 Функции", callback_data: "topic_4" },
            { id: 5, text: "🔒 Замыкания", callback_data: "topic_5" },
            { id: 6, text: "💻 ООП", callback_data: "topic_6" },
            { id: 7, text: "📜 DOM и события", callback_data: "topic_7" },
            { id: 8, text: "📨 Promise", callback_data: "topic_8" },
            { id: 9, text: "🔄 Циклы, логические операторы", callback_data: "topic_9" }
        ]
    },
    "React/Redux ⚛️": {
        topics: [
            { id: 1, text: "📦 Компоненты и пропсы", callback_data: "topic_1" },
            { id: 2, text: "🌀 Хуки", callback_data: "topic_2" },
            { id: 3, text: "🖼 Жизненный цикл", callback_data: "topic_3" },
            { id: 4, text: "🎨 Управление состоянием Redux", callback_data: "topic_4" },
            { id: 5, text: "⚙️ Оптимизация и мемоизация", callback_data: "topic_5" },
            { id: 6, text: "💾 Работа с API", callback_data: "topic_6" },
            { id: 7, text: "⚛️ Actions/Редюсеры", callback_data: "topic_7" },
            { id: 8, text: "🌀 TypeScript", callback_data: "topic_8" },
            { id: 9, text: "🔄 Thunks", callback_data: "topic_9" },
        ]
    },
    "HTML/CSS 🎨": {
        topics: [
            { id: 1, text: "🎨 Основы CSS", callback_data: "topic_1" },
            { id: 2, text: "📄 HTML", callback_data: "topic_2" },
            { id: 3, text: "📏 Блочная модель и отступы", callback_data: "topic_3" },
            { id: 4, text: "📐 Flexbox", callback_data: "topic_4" },
            { id: 5, text: "🔧 Анимации и переходы", callback_data: "topic_5" },
            { id: 6, text: "🖼 Работа с цветами и фонами", callback_data: "topic_6" },
            { id: 7, text: "🧩 Псевдоэлементы", callback_data: "topic_7" },
            { id: 8, text: "⚙️ Grid", callback_data: "topic_8" },
            { id: 9, text: "⚙️ Позиционирование", callback_data: "topic_8" }
        ]
    }
};

// Сессия для хранения прогресса пользователя
bot.use(session({
    initial: () => ({
        questionIndex: 0,
        currentTopic: '',
        answeredQuestions: [],
        correctAnswersCount: 0, // Счетчик правильных ответов
        lastQuestionMessageId: null, // ID последнего сообщения с вопросом
        lastImageMessageId: null // ID последнего сообщения с изображением
    })
}));

bot.api.setMyCommands([
    { command: 'start', description: 'Запустить бота' }
]);

const REQUIRED_CHANNEL = "@CodeFlowHub"; // Укажите ваш канал

bot.command('start', async (ctx) => {
    try {
        // Проверяем статус пользователя в канале
        const member = await bot.api.getChatMember(REQUIRED_CHANNEL, ctx.from.id);

        if (['member', 'administrator', 'creator'].includes(member.status)) {
            // Если пользователь подписан, продолжаем
            const keyboard = new Keyboard()
                .text('HTML/CSS 🎨').text('React/Redux ⚛️').row()
                .text('JavaScript ⚙️').resized();

            await ctx.reply('Привет! Выбери технологию для теста: 🚀', {
                reply_markup: keyboard,
            });
        } else {
            // Если пользователь не подписан
            const subscribeKeyboard = new InlineKeyboard()
                .url('Подписаться на канал', `https://t.me/${REQUIRED_CHANNEL.replace('@', '')}`);

            await ctx.reply('Для начала работы с ботом подпишитесь на наш канал:', {
                reply_markup: subscribeKeyboard,
            });
        }
    } catch (error) {
        console.error("Ошибка проверки подписки:", error);
        await ctx.reply('Произошла ошибка. Попробуйте позже.');
    }
});

bot.hears(['HTML/CSS 🎨', 'JavaScript ⚙️', 'React/Redux ⚛️'], async (ctx) => {
    const technology = ctx.message.text;
    const topic = topics[technology].topics.map(topic => topic.text);

    const keyboard = new Keyboard()
        .text(topic[0]).text(topic[1]).text(topic[2]).row()
        .text(topic[3]).text(topic[4]).text(topic[5]).row()
        .text(topic[6]).text(topic[7]).text(topic[8]).row().resized();

    ctx.session.currentTopic = technology; // Сохраняем выбранную технологию
    ctx.session.questionIndex = 0; // Сбрасываем индекс вопросов
    ctx.session.lastQuestionMessageId = null; // Сбрасываем ID последнего сообщения
    ctx.session.lastImageMessageId = null; // Сбрасываем ID последнего сообщения с изображением

    await ctx.reply(`Выберите тему по: ${technology}`, {
        reply_markup: keyboard
    });
});

bot.on("message", async (ctx) => {
    const topic = ctx.message.text.replace(/[\p{Emoji}\p{Emoji_Presentation}\p{Emoji_Modifier}\p{Emoji_Modifier_Base}\p{Emoji_Component}]+/gu, '').trim();

    ctx.session.currentTopic = topic; // Сохраняем выбранную тему
    ctx.session.questionIndex = 0; // Сбрасываем индекс вопросов

    await sendNextQuestion(ctx);
});

async function sendNextQuestion(ctx) {
    const { currentTopic, questionIndex, lastQuestionMessageId, lastImageMessageId } = ctx.session;

    // Удаляем предыдущее сообщение с вопросом, если оно есть
    if (lastQuestionMessageId) {
        try {
            await ctx.deleteMessage(lastQuestionMessageId);
        } catch (error) {
            console.error("Ошибка при удалении текстового сообщения:", error);
        }
    }

    // Удаляем предыдущее сообщение с изображением, если оно есть
    if (lastImageMessageId) {
        try {
            await ctx.deleteMessage(lastImageMessageId);
        } catch (error) {
            console.error("Ошибка при удалении сообщения с изображением:", error);
        }
    }

    // Получаем вопрос на основе индекса
    const question = getRandomQuestion(currentTopic, questionIndex);
    if (!question) {
        // Все вопросы завершены, отображаем результат
        await ctx.reply(`Тест завершен! Количество правильных ответов: ${ctx.session.correctAnswersCount} из 15 🤓`);
        ctx.session.correctAnswersCount = 0; // Сбрасываем счетчик для следующего теста
        ctx.session.currentTopic = ''; // Очищаем текущую тему
        ctx.session.questionIndex = 0; // Сбрасываем индекс вопросов
        ctx.session.lastQuestionMessageId = null; // Сбрасываем ID последнего сообщения
        ctx.session.lastImageMessageId = null; // Сбрасываем ID последнего сообщения с изображением
        return;
    }

    ctx.session.questionIndex += 1; // Переходим к следующему вопросу

    const answer = question.options.map(option => [
        InlineKeyboard.text(option.text, JSON.stringify({
            type: option.text,
            isCorrect: option.isCorrect,
        }))
    ]);

    const inlineAnswer = new InlineKeyboard(answer);

    if (question.image) {
        const message = await ctx.reply(`Вопрос ${questionIndex + 1}: ${question.text}`);
        ctx.session.lastQuestionMessageId = message.message_id; // Сохраняем ID текстового сообщения

        const imageMessage = await ctx.replyWithPhoto(new InputFile(`${question.image}`), {
            reply_markup: inlineAnswer
        });
        ctx.session.lastImageMessageId = imageMessage.message_id; // Сохраняем ID сообщения с изображением
    } else {
        const message = await ctx.reply(`Вопрос ${questionIndex + 1}: ${question.text}`, {
            reply_markup: inlineAnswer
        });
        ctx.session.lastQuestionMessageId = message.message_id; // Сохраняем ID сообщения
        ctx.session.lastImageMessageId = null; // Сбрасываем ID сообщения с изображением
    }
}

bot.on('callback_query:data', async (ctx) => {
    const callbackData = JSON.parse(ctx.callbackQuery.data);

    if (callbackData.isCorrect) {
        ctx.session.correctAnswersCount += 1; // Увеличиваем счетчик правильных ответов
        await ctx.reply('✅ Правильный ответ!');
    } else {
        await ctx.reply('❌ Неправильный ответ!');
    }

    await ctx.answerCallbackQuery();

    // Переходим к следующему вопросу
    await sendNextQuestion(ctx);
});

bot.catch((err) => {
    const ctx = err.ctx;
    console.error(`Ошибка при обработке обновления ${ctx.update.update_id}:`);
    const e = err.error;
    if (e instanceof GrammyError) {
        console.error("Ошибка в запросе:", e.description);
    } else if (e instanceof HttpError) {
        console.error("Не удалось связаться с Telegram:", e);
    } else {
        console.error("Неизвестная ошибка:", e);
    }
});

bot.start();