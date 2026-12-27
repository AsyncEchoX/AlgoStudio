import { array, define, ensure, grid, rectangular } from './shared'

const zeroes = define({
  id: 73, title: '矩阵置零', slug: 'set-matrix-zeroes', topic: '矩阵', difficulty: '中等',
  params: [['matrix', 'int[][]']], method: 'simulate',
  principle: '用第一列存每行标记，第一行存每列标记。因为两个标记区共享左上角且会被改写，先用两个布尔值单独保存它们原来是否需要清零。',
  variables: { firstRow: '原第一行是否含零', firstCol: '原第一列是否含零', i: '行下标', j: '列下标', m: '行数', n: '列数' },
  invariant: '内部标记扫描结束后，对 i,j > 0，matrix[i][0] 与 matrix[0][j] 是否为零准确反映原第 i 行、第 j 列是否存在零。消费标记期间它们保持不变。',
  time: 'O(mn)。扫描首行首列后，两次遍历内部区域，最后处理边缘。',
  space: 'O(1)。复用输入边缘作标记区，只需要常数个下标和布尔值。',
  mistakes: '扫描到零就立即清空整行整列会把人为写入的零再次传播。首行首列必须等内部处理完才能清空。',
  boundary: '允许空矩阵及单行单列。所有行必须等长。原题方法 setZeroes 修改原数组，simulate 返回修改结果供演示。',
  interview: '先从额外的行列布尔数组出发，再观察第一行和第一列可以复用。提前记住边缘原状态，就能把辅助空间降到常数。',
  template: 'if (a[i][j] == 0) a[i][0] = a[0][j] = 0;\n// 先标记所有内部单元，再重新遍历\nif (a[i][0] == 0 || a[0][j] == 0) a[i][j] = 0;\n// 最后按原始布尔值处理首行、首列',
  examples: [
    { input: { matrix: [[1, 1, 1], [1, 0, 1], [1, 1, 1]] }, expected: [[1, 0, 1], [0, 0, 0], [1, 0, 1]] },
    { input: { matrix: [[0, 1, 2, 0], [3, 4, 5, 2], [1, 3, 1, 5]] }, expected: [[0, 0, 0, 0], [0, 4, 5, 0], [0, 3, 1, 0]] },
    { input: { matrix: [[1], [0], [3]] }, expected: [[0], [0], [0]] },
    { input: { matrix: [] }, expected: [] }
  ],
  source: `public void setZeroes(int[][] matrix) { // 原地清空任何含原始零的行和列。
    if (matrix.length == 0 || matrix[0].length == 0) return; // #empty 没有可处理单元时直接退出。
    int m = matrix.length, n = matrix[0].length; // 读取矩阵尺寸。
    boolean firstRow = false, firstCol = false; // #start 保存标记区被改写之前的状态。
    for (int j = 0; j < n; j++) firstRow |= matrix[0][j] == 0; // #row 检查第一行原来是否已有零。
    for (int i = 0; i < m; i++) firstCol |= matrix[i][0] == 0; // #col 检查第一列原来是否已有零。
    for (int i = 1; i < m; i++) { // 略过第一行。
        for (int j = 1; j < n; j++) { // 略过第一列。
            if (matrix[i][j] == 0) matrix[i][0] = matrix[0][j] = 0; // #mark 遇到原始零，将对应行首和列首标记为零。
        }
    }
    for (int i = 1; i < m; i++) { // 再次遍历内部区域。
        for (int j = 1; j < n; j++) { // 两个方向中有一个标记即可。
            if (matrix[i][0] == 0 || matrix[0][j] == 0) matrix[i][j] = 0; // #clear 依据行列标记修改内部单元。
        }
    }
    if (firstRow) Arrays.fill(matrix[0], 0); // #clearRow 第一行若原本含零则整行清零。
    if (firstCol) for (int[] row : matrix) row[0] = 0; // #clearCol 最后处理第一列。
}

public int[][] simulate(int[][] matrix) { // 便于检查就地修改的结果。
    setZeroes(matrix); // #call 调用原题方法。
    return matrix; // #end 返回原矩阵。
}`,
  trace({ matrix: raw }, show) {
    const matrix = raw as number[][], m = matrix.length, n = matrix[0]?.length ?? 0
    rectangular(matrix)
    const stack = ['simulate()', 'setZeroes()']
    const view = (...keys: string[]) => [grid(matrix, keys)]
    show('call', 'call', '借用第一行与第一列记录需要清空的位置。', {}, view())
    let firstRow = false, firstCol = false
    const vars = () => ({ m, n, firstRow, firstCol })
    if (!m || !n) {
      show('empty', 'return', '矩阵中没有单元。', {}, view(), stack)
    } else {
      show('start', 'init', '先单独记下第一行与第一列的原始状态。', vars(), view(), stack)
      for (let j = 0; j < n; j++) {
        firstRow ||= matrix[0][j] === 0
        show('row', 'read', firstRow ? '第一行含有零。' : '第一行已检查部分没有零。', { ...vars(), j }, view('0,' + j), stack)
      }
      for (let i = 0; i < m; i++) {
        firstCol ||= matrix[i][0] === 0
        show('col', 'read', firstCol ? '第一列含有零。' : '第一列已检查部分没有零。', { ...vars(), i }, view(i + ',0'), stack)
      }
      for (let i = 1; i < m; i++) for (let j = 1; j < n; j++) {
        const zero = matrix[i][j] === 0
        if (zero) matrix[i][0] = matrix[0][j] = 0
        show('mark', zero ? 'write' : 'compare', zero ? '发现原始零，写入行首、列首标记。' : '当前单元非零，无需新增标记。',
          { ...vars(), i, j }, view(i + ',' + j, ...(zero ? [i + ',0', '0,' + j] : [])), stack)
      }
      for (let i = 1; i < m; i++) for (let j = 1; j < n; j++) {
        const clear = matrix[i][0] === 0 || matrix[0][j] === 0
        if (clear) matrix[i][j] = 0
        show('clear', clear ? 'write' : 'compare', clear ? '至少一个方向有标记，当前位置置零。' : '两个方向都无标记，保留原值。',
          { ...vars(), i, j }, view(i + ',' + j, i + ',0', '0,' + j), stack)
      }
      if (firstRow) {
        matrix[0].fill(0)
        show('clearRow', 'write', '第一行原本含零，清空第一行。', vars(), view(...matrix[0].map((_, j) => '0,' + j)), stack)
      }
      if (firstCol) for (let i = 0; i < m; i++) {
        matrix[i][0] = 0
        show('clearCol', 'write', '第一列原本含零，清空第 ' + (i + 1) + ' 行首项。', { ...vars(), row: matrix[i] }, view(i + ',0'), stack)
      }
    }
    show('end', 'return', '所有原始零的行和列都已清空。', {}, view())
    return matrix
  }
})

const spiral = define({
  id: 54, title: '螺旋矩阵', slug: 'spiral-matrix', topic: '矩阵', difficulty: '中等',
  params: [['matrix', 'int[][]']], method: 'spiralOrder',
  principle: '用上、下、左、右四条边界围住尚未访问的矩形。沿上边向右、右边向下、下边向左、左边向上，每走完一边就把它向内收一格。',
  variables: { top: '未读矩形的首行', bottom: '未读矩形的末行', left: '未读矩形的首列', right: '未读矩形的末列', ans: '按顺时针顺序读出的元素' },
  invariant: '每走完一条边并移动边界，剩下的所有未访问单元恰好组成新边界内的矩形。每条边的拐角不会重复访问。',
  time: 'O(mn)。每个单元只被加入结果一次，边界收缩次数受行列数限制。',
  space: '不计长度为 mn 的结果，辅助空间 O(1)，只用四个边界和循环变量。',
  mistakes: '只剩一行或一列时，不能继续反向遍历已经访问过的边。更新上、右边界后要再次检查剩余区域。',
  boundary: '空矩阵返回空列表。单行按从左到右，单列按从上到下输出。所有行长度相同。',
  interview: '不需要给每个单元打访问标记，因为顺时针从外圈剥离后，未访问区域始终是矩形；四条边界足以唯一描述它。',
  template: 'while (top <= bottom && left <= right) {\n    // 读上边后 top++，读右边后 right--\n    if (top <= bottom) { /* 读下边 */ bottom--; }\n    if (left <= right) { /* 读左边 */ left++; }\n}',
  examples: [
    { input: { matrix: [[1, 2, 3], [4, 5, 6], [7, 8, 9]] }, expected: [1, 2, 3, 6, 9, 8, 7, 4, 5] },
    { input: { matrix: [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12]] }, expected: [1, 2, 3, 4, 8, 12, 11, 10, 9, 5, 6, 7] },
    { input: { matrix: [[1], [2], [3]] }, expected: [1, 2, 3] },
    { input: { matrix: [[1, 2]] }, expected: [1, 2] }
  ],
  source: `public List<Integer> spiralOrder(int[][] matrix) { // 按顺时针从外向内收集元素。
    List<Integer> ans = new ArrayList<>(); // 存放访问顺序。
    if (matrix.length == 0) return ans; // #empty 没有行时不能访问第一行。
    int top = 0, bottom = matrix.length - 1; // 上下边界均包含在内。
    int left = 0, right = matrix[0].length - 1; // #start 左右边界均包含在内。
    while (top <= bottom && left <= right) { // 只要仍有未访问的矩形就继续。
        for (int j = left; j <= right; j++) ans.add(matrix[top][j]); // #top 从左到右读上边。
        top++; // #shrinkT 排除刚读完的一行。
        for (int i = top; i <= bottom; i++) ans.add(matrix[i][right]); // #right 从上到下读右边。
        right--; // #shrinkR 排除刚读完的一列。
        if (top <= bottom) { // 防止仅有的一行被重复读取。
            for (int j = right; j >= left; j--) ans.add(matrix[bottom][j]); // #bottom 从右到左读下边。
            bottom--; // #shrinkB 排除下边。
        }
        if (left <= right) { // 防止仅有的一列被重复读取。
            for (int i = bottom; i >= top; i--) ans.add(matrix[i][left]); // #left 从下到上读左边。
            left++; // #shrinkL 排除左边。
        }
    }
    return ans; // #end 矩形耗尽，返回访问顺序。
}`,
  trace({ matrix: raw }, show) {
    const matrix = raw as number[][], ans: number[] = [], seen: string[] = []
    rectangular(matrix)
    let top = 0, bottom = matrix.length - 1, left = 0, right = (matrix[0]?.length ?? 0) - 1
    const vars = () => ({ top, bottom, left, right })
    const view = (...keys: string[]) => [
      { ...grid(matrix, keys), settled: seen },
      array(ans, { title: '访问顺序 ans', active: ans.length ? [ans.length - 1] : [] })
    ]
    if (!matrix.length) {
      show('empty', 'return', '矩阵为空。', {}, view())
      return ans
    }
    const read = (edge: string, direction: string, i: number, j: number) => {
      const key = i + ',' + j
      ans.push(matrix[i][j])
      seen.push(key)
      show(edge, 'visit', direction + '访问 [' + key + ']，追加 ' + matrix[i][j] + '。', { ...vars(), i, j }, view(key))
    }
    show('start', 'init', '用四条边界表示还未读取的矩形。', vars(), view())
    while (top <= bottom && left <= right) {
      for (let j = left; j <= right; j++) read('top', '向右', top, j)
      top++
      show('shrinkT', 'move', '上边界向下收一行。', vars(), view())
      for (let i = top; i <= bottom; i++) read('right', '向下', i, right)
      right--
      show('shrinkR', 'move', '右边界向左收一列。', vars(), view())
      if (top <= bottom) {
        for (let j = right; j >= left; j--) read('bottom', '向左', bottom, j)
        bottom--
        show('shrinkB', 'move', '下边界向上收一行。', vars(), view())
      }
      if (left <= right) {
        for (let i = bottom; i >= top; i--) read('left', '向上', i, left)
        left++
        show('shrinkL', 'move', '左边界向右收一列。', vars(), view())
      }
    }
    show('end', 'return', '已访问全部 ' + ans.length + ' 个单元。', vars(), view())
    return ans
  }
})

const rotateMatrix = define({
  id: 48, title: '旋转图像', slug: 'rotate-image', topic: '矩阵', difficulty: '中等',
  params: [['matrix', 'int[][]']], method: 'simulate',
  principle: '顺时针旋转 90° 会把 (i,j) 送到 (j,n−1−i)。把这个映射拆成沿主对角线转置、水平翻转每一行，两步都能原地完成。',
  variables: { n: '方阵边长', i: '当前行', j: '当前列', l: '行反转的左端', r: '行反转的右端', t: '交换临时值' },
  invariant: '转置只处理主对角线上方的每对镜像单元。转置后，逐行反转使原来每个 (i,j) 最终落到 (j,n−1−i)。',
  time: 'O(n²)。转置交换 n(n−1)/2 对元素，再对 n 行分别做 ⌊n/2⌋ 次交换。',
  space: 'O(1)。只需下标和一个交换临时值，直接修改原方阵。',
  mistakes: '转置时若枚举整个矩阵，每对元素会被交换两次。转置后应反转每一行，改为反转列会得到逆时针方向。',
  boundary: '只接受 n×n 方阵。空方阵和单元素矩阵保持原样，奇数阶的中心元素不动。原题入口为 rotate。',
  interview: '我从坐标变换推导操作顺序。先转置交换行列下标，再逐行反转替换列坐标，两步都只交换成对的单元。',
  template: 'for (int i = 0; i < n; i++)\n    for (int j = i + 1; j < n; j++) { /* 交换 a[i][j] 与 a[j][i] */ }\nfor (int[] row : a) { /* 双指针反转 row */ }',
  examples: [
    { input: { matrix: [[1, 2, 3], [4, 5, 6], [7, 8, 9]] }, expected: [[7, 4, 1], [8, 5, 2], [9, 6, 3]] },
    { input: { matrix: [[1, 2], [3, 4]] }, expected: [[3, 1], [4, 2]] },
    { input: { matrix: [[5]] }, expected: [[5]] },
    { input: { matrix: [] }, expected: [] }
  ],
  source: `public void rotate(int[][] matrix) { // 在原方阵上顺时针旋转九十度。
    int n = matrix.length; // #start 读取方阵边长。
    for (int i = 0; i < n; i++) { // 逐行处理上三角区域。
        for (int j = i + 1; j < n; j++) { // 只枚举主对角线以上的位置。
            int t = matrix[i][j]; // #pick 暂存上三角元素。
            matrix[i][j] = matrix[j][i]; // 用下三角的镜像元素覆盖它。
            matrix[j][i] = t; // #transpose 写回镜像位置，完成一次转置交换。
        }
    }
    for (int[] row : matrix) { // #row 转置完成，逐行水平翻转。
        for (int l = 0, r = n - 1; l < r; l++, r--) { // 从行两端向中间靠拢。
            int t = row[l]; // #read 保存左端值。
            row[l] = row[r]; // 右端值放到左端。
            row[r] = t; // #flip 原左端值放到右端。
        }
    }
}

public int[][] simulate(int[][] matrix) { // 教学入口，返回原地修改后的矩阵。
    rotate(matrix); // #call 调用原题方法。
    return matrix; // #end 直接返回原引用。
}`,
  trace({ matrix: raw }, show) {
    const matrix = raw as number[][], n = matrix.length
    ensure(matrix.every(row => row.length === n), '原地旋转要求每一行的长度都等于总行数。')
    const stack = ['simulate()', 'rotate()']
    const view = (...keys: string[]) => [grid(matrix, keys)]
    show('call', 'call', '目标是顺时针转动 90°。', {}, view())
    show('start', 'init', '先沿主对角线转置。', { n }, view(), stack)
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const t = matrix[i][j], a = i + ',' + j, b = j + ',' + i
      show('pick', 'read', '选中关于主对角线对称的两项。', { n, i, j, t }, view(a, b), stack)
      matrix[i][j] = matrix[j][i]
      matrix[j][i] = t
      show('transpose', 'swap', '交换 [' + a + '] 与 [' + b + ']。', { n, i, j, t }, view(a, b), stack)
    }
    for (let i = 0; i < n; i++) {
      const row = matrix[i]
      show('row', 'visit', '转置已完成，现在水平翻转第 ' + (i + 1) + ' 行。', { n, row }, view(...row.map((_, j) => i + ',' + j)), stack)
      for (let l = 0, r = n - 1; l < r; l++, r--) {
        const t = row[l], a = i + ',' + l, b = i + ',' + r
        show('read', 'read', '读取左端 ' + t + '，准备与行内镜像值交换。', { n, row, l, r, t }, view(a, b), stack)
        row[l] = row[r]
        row[r] = t
        show('flip', 'swap', '水平交换第 ' + l + ' 列与第 ' + r + ' 列。', { n, row, l, r, t }, view(a, b), stack)
      }
    }
    show('end', 'return', '全部行翻转完成，得到顺时针旋转结果。', {}, view())
    return matrix
  }
})

const searchMatrix = define({
  id: 240, title: '搜索二维矩阵 II', slug: 'search-a-2d-matrix-ii', topic: '矩阵', difficulty: '中等',
  params: [['matrix', 'int[][]'], ['target', 'int']], method: 'searchMatrix',
  principle: '矩阵每行从左到右、每列从上到下均有序。站在右上角，向左只会变小，向下只会变大。一次比较便能排除一整行或一整列。',
  variables: { i: '仍可能含目标的最上行', j: '仍可能含目标的最右列', target: '待查值', value: '候选矩形的右上角值' },
  invariant: '目标若存在，且尚未找到，一定在行号 ≥ i、列号 ≤ j 的剩余矩形内。每次移动都保持这个条件。',
  time: 'O(m+n)。最多向左走 n 步，向下走 m 步，不会回到之前的行列。',
  space: 'O(1)。只需当前行列下标与一个比较值。',
  mistakes: '本题只保证行列分别递增，跨行拼成的一维数组可能无序。右上角过大时应排除整列，过小时排除整行。',
  boundary: '允许相等元素。输入需要行列分别非递减且各行等长。空矩阵或走出左边、下边界后返回 false。',
  interview: '右上角是当前行最大值、当前列最小值，比较后总能舍弃其中一条边。由矩形的长宽之和逐步减少得到线性上界。',
  template: 'int i = 0, j = matrix[0].length - 1;\nwhile (i < matrix.length && j >= 0) {\n    int value = matrix[i][j];\n    if (value == target) return true;\n    if (value > target) j--; else i++;\n}\nreturn false;',
  examples: [
    { input: { matrix: [[1, 4, 7, 11], [2, 5, 8, 12], [3, 6, 9, 16]], target: 5 }, expected: true },
    { input: { matrix: [[1, 3], [2, 4]], target: 0 }, expected: false },
    { input: { matrix: [[1, 2], [3, 5]], target: 4 }, expected: false },
    { input: { matrix: [[9]], target: 9 }, expected: true }
  ],
  source: `public boolean searchMatrix(int[][] matrix, int target) { // 查找行列分别有序的矩阵。
    if (matrix.length == 0) return false; // #empty 没有行则无解。
    int i = 0, j = matrix[0].length - 1; // #start 选择整个矩阵的右上角。
    while (i < matrix.length && j >= 0) { // 候选矩形非空时继续。
        int value = matrix[i][j]; // #read 读取当前行最大、当前列最小的候选值。
        if (value == target) return true; // #hit 找到目标即可提前返回。
        if (value > target) j--; // #left 该列从此处往下都过大。
        else i++; // #down 该行从此处往左都过小。
    }
    return false; // #miss 候选矩形为空。
}`,
  trace({ matrix: raw, target: t }, show) {
    const matrix = raw as number[][], target = t as number
    rectangular(matrix)
    ensure(matrix.every((row, i) => row.every((x, j) => (!i || x >= matrix[i - 1][j]) && (!j || x >= row[j - 1]))),
      '每行从左往右、每列从上往下都应为非递减顺序。')
    let i = 0, j = (matrix[0]?.length ?? 0) - 1
    const view = () => [{
      ...grid(matrix, i < matrix.length && j >= 0 ? [i + ',' + j] : []),
      muted: matrix.flatMap((row, a) => row.flatMap((_, b) => a < i || b > j ? [a + ',' + b] : []))
    }]
    if (!matrix.length) {
      show('empty', 'return', '矩阵为空，找不到目标。', { target }, view())
      return false
    }
    show('start', 'init', '从右上角搜索 ' + target + '。', { target, i, j }, view())
    while (i < matrix.length && j >= 0) {
      const value = matrix[i][j]
      show('read', 'compare', '比较右上角 ' + value + ' 与目标 ' + target + '。', { target, i, j, value }, view())
      if (value === target) {
        show('hit', 'return', '在 [' + i + ', ' + j + '] 找到了目标。', { target, i, j, value }, view())
        return true
      }
      if (value > target) {
        j--
        show('left', 'move', '这一列下方都不小于 ' + value + '，排除整列。', { target, i, j, value }, view())
      } else {
        i++
        show('down', 'move', '这一行左侧都不大于 ' + value + '，排除整行。', { target, i, j, value }, view())
      }
    }
    show('miss', 'return', '候选矩形已经为空。', { target, i, j }, view())
    return false
  }
})

export const matrices = [zeroes, spiral, rotateMatrix, searchMatrix]
