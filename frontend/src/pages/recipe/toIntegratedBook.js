// 레시피북을 다 만든 뒤 「다른 것도 추가해 한 권으로」를 고르면, 이 책에 담긴 레시피를 통합 책의 항목으로 넘긴다.
import { CHAPTERS } from './mock.js';
import { RECIPE_EXAMPLES } from './recipeExamples.js';

export const RECIPE_HANDOFF_KEY = 're-integrated-book-recipe-handoff';

export function recipeHandoffItems(spreads, my) {
  const keys = [...new Set((spreads || []).map((spread) => spread.recipe).filter(Boolean))];
  const samples = CHAPTERS.flatMap((chapter) => chapter.items);
  return keys.flatMap((key) => {
    if (key === 'cur') {
      if (!my.recipeName?.trim()) return [];
      const { recipeName, ingredients = [], steps = [], servings = '', writtenText = '' } = my;
      return [{ type: 'recipe', title: recipeName.trim(), sourceId: 'cur', content: { key: 'cur', servings, ingredients, steps, writtenText },
        body: [servings, writtenText, ...ingredients.map((item) => `${item.name || ''} ${item.amount || ''}`), ...steps.map((step) => (typeof step === 'string' ? step : step?.t || ''))].filter(Boolean).join('\n') }];
    }
    const sample = samples.find((item) => `m${item.id}` === key);
    if (!sample) return [];
    const example = RECIPE_EXAMPLES[sample.id] || {};
    const recipe = { title: sample.name, by: sample.by, meta: example.meta || '', ingredients: example.ingredients || [], steps: example.steps || [] };
    return [{ type: 'recipe', title: recipe.title, sourceId: key,
      body: [recipe.meta, ...recipe.ingredients.map((value) => `${value[0]} ${value[1]}`), ...recipe.steps].filter(Boolean).join('\n'),
      content: { meta: recipe.meta, author: recipe.by, ingredients: recipe.ingredients, steps: recipe.steps } }];
  });
}
