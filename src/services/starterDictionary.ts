// Original short glosses for initial local use. Preserve user-entered fields on import.
import type {Sense} from './dictionary'
const entries=[['journey','旅程','n.'],['book','書','n.'],['take part in','參加','phr.'],['take off','起飛','phr.'],['practice','練習','n.'],['apple','蘋果','n.'],['learn','學習','v.'],['develop','發展','v.'],['language','語言','n.'],['experience','經驗','n.'],['curious','好奇的','adj.'],['achieve','達成','v.'],['opportunity','機會','n.'],['environment','環境','n.'],['prepare','準備','v.'],['important','重要的','adj.'],['remember','記得','v.'],['increase','增加','v.'],['improve','改善','v.'],['review','複習','v.']]
export const starterDictionary:Record<string,Sense[]>=Object.fromEntries(entries.map(([word,meaning,pos])=>[word,[{meaning,pos}]]))

const commonGlosses = `awe|n.|敬畏
awe|v.|使敬畏；使驚嘆
adapt|v.|適應；改編
admire|v.|欣賞；敬佩
afford|v.|負擔得起
analyze|v.|分析
approach|v.|接近
approach|n.|方法
argue|v.|爭論；主張
assume|v.|假設
attempt|v.|嘗試
avoid|v.|避免
benefit|n.|好處
benefit|v.|使受益
challenge|n.|挑戰
clarify|v.|澄清
combine|v.|結合
compare|v.|比較
compete|v.|競爭
concentrate|v.|專注；集中
conclude|v.|下結論；結束
confident|adj.|有信心的
consider|v.|考慮；認為
contribute|v.|貢獻；促成
convince|v.|說服
create|v.|創造
decrease|v.|減少
define|v.|定義
demonstrate|v.|示範；證明
depend|v.|依賴；取決於
describe|v.|描述
determine|v.|決定；判定
discover|v.|發現
distinguish|v.|區分
effect|n.|影響；效果
encourage|v.|鼓勵
engage|v.|參與；吸引
establish|v.|建立；證實
evaluate|v.|評估
evidence|n.|證據
expand|v.|擴大
explain|v.|解釋
familiar|adj.|熟悉的
feature|n.|特色
flexible|adj.|有彈性的
focus|v.|專注
focus|n.|焦點
frequent|adj.|頻繁的
include|v.|包含
individual|n.|個人；個體
individual|adj.|個別的
influence|n.|影響力
influence|v.|影響
inform|v.|通知
involve|v.|涉及；使參與
issue|n.|議題；一期
issue|v.|發行；發布
maintain|v.|維持
method|n.|方法
observe|v.|觀察；遵守
obtain|v.|獲得
occur|v.|發生
organize|v.|組織；整理
participate|v.|參與
perform|v.|表演；執行
policy|n.|政策；方針
predict|v.|預測
prevent|v.|防止
process|n.|過程
process|v.|處理
progress|n.|進展
provide|v.|提供
quality|n.|品質；特質
recognize|v.|認出；承認
record|n.|紀錄
record|v.|記錄；錄製
reduce|v.|減少
refer|v.|提到；查閱
reflect|v.|反映；反思
relate|v.|與……有關；敘述
require|v.|需要；要求
research|n.|研究
respond|v.|回應
responsible|adj.|負責的
select|v.|選擇
significant|adj.|重要的；顯著的
suggest|v.|建議；顯示
support|v.|支持
survive|v.|存活
understand|v.|理解
value|n.|價值
value|v.|重視
carry out|phr.|執行
come across|phr.|偶然遇到
depend on|phr.|依賴；取決於
find out|phr.|查明
give up|phr.|放棄
look after|phr.|照顧
make up|phr.|編造；構成；和好
work out|phr.|想出；鍛鍊
take off|phr.|脫下；突然走紅
book|v.|預約`
for (const line of commonGlosses.split('\n')) {
  const [word, pos, meaning] = line.split('|')
  const senses = starterDictionary[word] ??= []
  senses.push({ meaning, pos })
}
