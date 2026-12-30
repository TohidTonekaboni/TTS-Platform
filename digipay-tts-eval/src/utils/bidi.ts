// Latin product names and acronyms may come before the first Persian word.
export function textDirection(value: string) {
  return /(?=\p{Letter})\p{Script=Arabic}/u.test(value) ? 'rtl' : 'ltr';
}

// Keep punctuation inside identifiers, dates and amounts, outside sentence endings.
const token = /([A-Za-z]+(?:[ \t]+[A-Za-z]+)+(?![A-Za-z\d])|[+−#-]?[A-Za-z\d۰-۹٠-٩]+(?:[./:_–,٬٫-][A-Za-z\d۰-۹٠-٩]+)*(?:[%٪])?)/u;

export function mixedParts(value: string) {
  return value.split(token);
}
