const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const scripts = path.join(__dirname, '..', '스크립트');
const graphs = fs.readFileSync(path.join(scripts, '06_도형', '그래프·표.jsx'), 'utf8');
const map = fs.readFileSync(path.join(scripts, '04_지구과학', '세계지도.jsx'), 'utf8');
const circuit = fs.readFileSync(path.join(scripts, '01_물리학', '전기 회로도.jsx'), 'utf8');
const getFunctions = (source, start, end, names) => {
    const context = vm.createContext({});
    return vm.runInContext(source.slice(source.indexOf(start), source.indexOf(end)) + '\n({' + names.join(',') +'})', context);
};
const axis = getFunctions(graphs, 'function graphAxisGap(', '    function makeAxisTicksEngine()', ['graphAxisGap','graphAxisParts']);
const gap = axis.graphAxisGap(0, 100, 20);
assert.equal(JSON.stringify(axis.graphAxisParts(0, 100, gap)), '[[0,18.4],[21.6,100]]');
const table = getFunctions(graphs, 'function tableTextRows(', '    function makeTableEngine()', ['tableTextRows','tableLegendRows','fitLinkedSizes']);
assert.equal(JSON.stringify(table.tableTextRows('A\tB\r\nC\tD')), '[["A","B"],["C","D"]]');
assert.equal(JSON.stringify(table.tableLegendRows('40\t음영')), '[{"key":"40","text":"음영","tone":40}]');
assert.equal(JSON.stringify(table.fitLinkedSizes([4,4,4],[true,true,false],[8,1,5])), '[8,8,5]');
const overlay = getFunctions(map, 'function mapLineOutsideLabelBoxes(', '    function mapGeometry(', ['mapLineOutsideLabelBoxes','mapLabelBox']);
assert.equal(JSON.stringify(overlay.mapLineOutsideLabelBoxes([[0,0],[20,0]],[overlay.mapLabelBox(10,0,4,2,0,1)])),
    '[[[0,0],[7,0]],[[13,0],[20,0]]]');
const setup = circuit.slice(circuit.indexOf('var PX_PER_MM'), circuit.indexOf('function inductorPrims'));
const selector = vm.runInNewContext(setup+'\nselectorSwitchPrimitives(18,15,10,2)');
assert.equal(JSON.stringify(selector[0].points),'[0,0,18,0]');
assert.equal(JSON.stringify(selector.slice(1).map(p=>[p.x,p.y])),'[[0,0],[15,-10],[15,10]]');
console.log('PASS: axis breaks, table text and legend, map label gap, circuit selector');
