import React, { useState, useRef, useEffect, forwardRef, useImperativeHandle } from 'react';
import { Input } from './ui/input';

/**
 * PinInput 组件 - 用于输入四位数字密码
 * 支持自动聚焦、键盘导航、粘贴功能
 */
export const PinInput = forwardRef(({
  length = 4,
  onChange,
  onComplete,
  placeholder = '',
  disabled = false,
  error = false,
  success = false
}, ref) => {
  const [pins, setPins] = useState(Array(length).fill(''));
  const inputRefs = useRef([]);

  // 处理输入变化
  const handleChange = (index, value) => {
    if (disabled) return;

    // 只允许数字
    const numericValue = value.replace(/[^0-9]/g, '');
    if (numericValue.length > 1) return; // 只接受单个字符

    const newPins = [...pins];
    newPins[index] = numericValue;
    setPins(newPins);

    // 触发 onChange 回调
    onChange && onChange(newPins.join(''));

    // 如果有值且不是最后一个输入框，自动聚焦到下一个
    if (numericValue && index < length - 1) {
      inputRefs.current[index + 1].focus();
    }

    // 如果所有输入框都填满了，触发完成回调
    if (newPins.every(pin => pin !== '') && onComplete) {
      onComplete(newPins.join(''));
    }
  };

  // 处理键盘事件
  const handleKeyDown = (index, e) => {
    if (disabled) return;

    if (e.key === 'Backspace' && !pins[index] && index > 0) {
      // 如果当前输入框为空，按退格键时聚焦到前一个输入框
      inputRefs.current[index - 1].focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      // 左箭头键
      inputRefs.current[index - 1].focus();
    } else if (e.key === 'ArrowRight' && index < length - 1) {
      // 右箭头键
      inputRefs.current[index + 1].focus();
    } else if (e.key === 'Delete' && index < length - 1) {
      // 删除键
      handleChange(index, '');
      inputRefs.current[index + 1].focus();
    }
  };

  // 处理粘贴事件
  const handlePaste = (index, e) => {
    if (disabled) return;

    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/[^0-9]/g, '');

    if (pasteData.length >= length) {
      // 如果粘贴的数据长度大于等于输入框数量，直接填充
      const newPins = pasteData.slice(0, length).split('');
      setPins(newPins);
      onChange && onChange(newPins.join(''));
      if (onComplete && newPins.every(pin => pin !== '')) {
        onComplete(newPins.join(''));
      }
    } else {
      // 否则从当前输入框开始填充
      const newPins = [...pins];
      let pasteIndex = 0;
      for (let i = index; i < length && pasteIndex < pasteData.length; i++) {
        newPins[i] = pasteData[pasteIndex];
        pasteIndex++;
      }
      setPins(newPins);
      onChange && onChange(newPins.join(''));

      // 聚焦到最后一个被填充的输入框的下一个位置
      const nextIndex = Math.min(index + pasteData.length, length - 1);
      inputRefs.current[nextIndex].focus();

      if (onComplete && newPins.every(pin => pin !== '')) {
        onComplete(newPins.join(''));
      }
    }
  };

  // 处理输入框聚焦
  const handleFocus = (index) => {
    if (disabled) return;
    inputRefs.current[index].select(); // 自动选择内容以便覆盖
  };

  // 清空输入
  const clear = () => {
    const newPins = Array(length).fill('');
    setPins(newPins);
    onChange && onChange('');
    // 聚焦到第一个输入框
    if (inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  };

  // 通过 useImperativeHandle 暴露 clear 方法到父组件
  useImperativeHandle(ref, () => ({
    clear
  }));

  return (
    <div className="flex items-center justify-center gap-3">
      {Array.from({ length }).map((_, index) => (
        <Input
          key={index}
          ref={(el) => (inputRefs.current[index] = el)}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={1}
          value={pins[index]}
          onChange={(e) => handleChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          onPaste={handlePaste.bind(null, index)}
          onFocus={handleFocus.bind(null, index)}
          disabled={disabled}
          className={`
            w-12 h-12 text-center text-lg font-bold
            border-2 rounded-lg
            ${success ? 'border-green-500 focus:border-green-500' : error ? 'border-red-500 focus:border-red-500' : 'border-gray-300 focus:border-blue-500'}
            ${disabled ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}
          `}
          placeholder={placeholder}
        />
      ))}
    </div>
  );
});
