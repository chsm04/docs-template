const LABEL = { fail: '실패', warn: '경고', skip: '건너뜀' };

export function format(results) {
  const lines = results.map((r) =>
    r.file
      ? `${LABEL[r.level]} [${r.check}] ${r.file}: ${r.message}`
      : `${LABEL[r.level]} [${r.check}]: ${r.message}`,
  );
  const n = (level) => results.filter((r) => r.level === level).length;
  lines.push(`doccheck: 실패 ${n('fail')}, 경고 ${n('warn')}, 건너뜀 ${n('skip')}`);
  return lines.join('\n');
}

export function exitCode(results) {
  return results.some((r) => r.level === 'fail') ? 1 : 0;
}
