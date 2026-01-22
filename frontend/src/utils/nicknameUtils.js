import { NICKNAME_CONFIG } from '../constants/config';

/**
 * 生成随机昵称
 * @param {Object} options - 选项
 * @param {Array} options.existingNicknames - 现有的昵称列表，用于避免重复
 * @param {string} options.prefix - 可选的前缀
 * @param {string} options.suffix - 可选的后缀
 * @param {Array} options.adjectives - 可选的形容词列表
 * @param {Array} options.nouns - 可选的名词列表
 * @returns {string} 随机生成的昵称
 */
export function generateRandomNickname(options = {}) {
  const {
    existingNicknames = [],
    prefix = '',
    suffix = '',
    adjectives = NICKNAME_CONFIG.adjectives,
    nouns = NICKNAME_CONFIG.fruitsAndVegetables // 使用水果和蔬菜合集
  } = options;
  
  let newNickname;
  let attempts = 0;
  const maxAttempts = 100; // 最大尝试次数，防止无限循环
  
  do {
    const randomAdjective = adjectives[Math.floor(Math.random() * adjectives.length)];
    const randomNoun = nouns[Math.floor(Math.random() * nouns.length)];
    
    // 确保形容词末尾没有"的"字，避免重复
    const cleanAdjective = randomAdjective.endsWith('的') ? randomAdjective.slice(0, -1) : randomAdjective;
    
    // 构建昵称：前缀 + 形容词 + 的 + 名词 + 后缀
    newNickname = `${prefix}${cleanAdjective}的${randomNoun}${suffix}`;
    attempts++;
    
    // 检查新昵称是否与现有昵称冲突
    if (!existingNicknames.includes(newNickname)) {
      // 如果不冲突，则跳出循环
      break;
    }
    
  } while (attempts < maxAttempts);
  
  // 如果尝试次数过多仍未找到合适的昵称，使用时间戳确保唯一性
  if (attempts >= maxAttempts) {
    const randomAdjective = adjectives[Math.floor(Math.random() * adjectives.length)];
    const randomNoun = nouns[Math.floor(Math.random() * nouns.length)];
    const cleanAdjective = randomAdjective.endsWith('的') ? randomAdjective.slice(0, -1) : randomAdjective;
    newNickname = `${prefix}${cleanAdjective}的${randomNoun}_${Date.now()}`;
  }
  
  return newNickname;
}

/**
 * 检查昵称是否唯一
 * @param {string} nickname - 待检查的昵称
 * @param {Array} existingNicknames - 现有的昵称列表
 * @returns {boolean} 是否唯一
 */
export function isNicknameUnique(nickname, existingNicknames) {
  return !existingNicknames.includes(nickname);
}

/**
 * 生成不重复的随机昵称
 * @param {Array} existingNicknames - 现有的昵称列表
 * @param {Object} options - 生成选项
 * @returns {string} 不重复的随机昵称
 */
export function generateUniqueRandomNickname(existingNicknames, options = {}) {
  const maxAttempts = 10;
  
  for (let i = 0; i < maxAttempts; i++) {
    const nickname = generateRandomNickname({
      ...options,
      existingNicknames
    });
    
    if (isNicknameUnique(nickname, existingNicknames)) {
      return nickname;
    }
  }
  
  // 如果多次尝试后仍无法生成唯一昵称，使用时间戳
  const randomAdjective = NICKNAME_CONFIG.adjectives[Math.floor(Math.random() * NICKNAME_CONFIG.adjectives.length)];
  const randomNoun = NICKNAME_CONFIG.fruitsAndVegetables[Math.floor(Math.random() * NICKNAME_CONFIG.fruitsAndVegetables.length)];
  const cleanAdjective = randomAdjective.endsWith('的') ? randomAdjective.slice(0, -1) : randomAdjective;
  return `${cleanAdjective}的${randomNoun}_${Date.now()}`;
}