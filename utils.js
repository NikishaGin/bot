

const questionsTest = require('./questionsTest.json');

const getRandomQuestion = (topic, index) => {
    const questionsTopic = questionsTest[topic];

    // Проверяем, есть ли вопрос с текущим индексом
    if (index < questionsTopic.length) {
        return questionsTopic[index];
    }

    // Если индекс превышает количество вопросов, возвращаем null
    return null;
};

const getCorrectAnswer = (topic, id) => {
    const question = questions[topic].find((question) => question.id === id);
    return question.options.find((option) => option.isCorrect).text;
};

module.exports = { getRandomQuestion, getCorrectAnswer };
