// Split only author-entered blank lines; keep every separator, space and character.
export function descriptionParagraphs(text='') {
 const parts=text.split(/(\r?\n[\t ]*\r?\n(?:[\t ]*\r?\n)*)/),paragraphs=[];
 for(let i=0;i<parts.length;i+=2)if(parts[i]||parts[i+1])paragraphs.push(parts[i]+(parts[i+1]||''));
 return paragraphs;
}
