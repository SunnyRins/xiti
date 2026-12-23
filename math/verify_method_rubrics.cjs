// Run with Node after compiling build_method_rubrics.py.
const assert = require('node:assert/strict');
const rubrics = require('./dist/method-rubrics.json');
const fs = require('node:fs');
const vm = require('node:vm');
const context = vm.createContext({data:rubrics});
vm.runInContext(fs.readFileSync('./dist/method.js','utf8')+'\nrubrics=data;',context);
function accepts(id,text){
  return context.assessMethod({id},text).status==='pass';
}

const examples = {
  '2025-3':'b/a=√7；e²=1+(b/a)²',
  '2025-1':'i²=−1；取i的系数',
  '2025-2':'全集8个减去3个',
  '2025-4':'a=π/3+kπ/2；取最小正值',
  '2025-5':'偶性变正；周期加2代入',
  '2025-7':'作距离1的平行线；近线相交远线相离',
  '2025-12':'切点斜率等于2；切点代入两式',
  '2025-13':'q⁴=64/4；取正根',
  '2025-14':'1−(4/5)³；期望线性求和',
  '2024-1':'数轴取覆盖部分，判断端点开闭',
  '2024-2':'等式两边同乘i；i²=-1',
  '2024-3':'配方求圆心；点到直线距离公式',
  '2024-4':'通项指数等于3；组合数求系数',
  '2024-5':'展开后两向量等长；等长垂直作反例，反之必要',
  '2024-6':'峰谷相距半个周期；T=2π/ω',
  '2024-7':'2.1lnN₁=3.15lnN₂；把系数写成指数',
  '2024-11':'2p=16；焦点在x轴正方向',
  '2024-12':'cosβ=-cosα；取α=π/3',
  '2023-1':'(x−3)(x+2)≥0；与M取交',
  '2023-2':'分母有理化；求共轭再相减',
  '2023-3':'垂直说明点积为零；交叉项为0且等模',
  '2023-4':'底数大于1，内层递减；a/2≥1',
  '2023-5':'e₂²=3/4，除以3得e₁²；e₁²=1−1/a²',
  '2023-6':'连圆心切点构造直角三角形；半角用二倍角',
  '2023-8':'和差公式求sin(α+β)；余弦二倍角公式',
  '2023-13':'两门各选一；三门1+2或2+1',
  '2023-14':'侧棱投影勾股求高；高和两底面积代入棱台体积',
  'r654-12':'cosC余弦定理；sinA，b正弦定理',
  'r756-6':'正弦定理角化边；cosC余弦定理',
  'r737-15':'正弦定理求边比；cosC余弦定理；二倍角求sin2C和cos2C；差角公式求sin(2C-π/6)',
};
for (const [id, text] of Object.entries(examples))
  assert.ok(accepts(id, text), id+' should accept '+text);
const rejected = [
  ['r654-12','cosC正弦定理；sinA，b余弦定理'],
  ['r654-12','正弦定理；余弦定理'],
  ['r654-12','正弦定理求b'],
  ['r737-15','正弦定理求边比；cosC余弦定理'],
  ['r757-15','正弦定理求sinB；余弦定理求c'],
  ['2024-3','圆的公式；直线的公式'],
  ['2025-1','1'],
];
for(const [id,text] of rejected)assert.ok(!accepts(id,text),id+' should not accept '+text);
for(const routes of Object.values(rubrics)){
  for(const route of routes){
    assert.ok(route.length>0);
    for(const step of route){
      assert.ok(step.label&&step.match.length);
      for(const pattern of step.match){
        const exp=new RegExp(pattern,'iu');
        assert.ok(!exp.test(''));
      }
    }
  }
}
console.log('Checked all stored expressions and '+(Object.keys(examples).length+rejected.length)+' positive/negative reasoning cases.');
