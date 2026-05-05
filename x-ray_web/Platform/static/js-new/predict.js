// 分页配置
const PAGE_SIZE = 5; // 每页显示的数据条数
let currentPage = 1;
let totalPages = 1;
let currentData = []; // 存储当前的预测结果数据

// 初始化函数
function initPredictPage() {
  console.log('初始化预测页面');
  // 绑定切换按钮事件（如果需要保留批量模式）
  $('#singleDataBtn').click(() => switchMode('single'));
  $('#batchDataBtn').click(() => switchMode('batch'));
  // 初始化预测显示
  setupPredictionDisplay();
  // 加载测试数据
  loadTestData();
}

// 切换显示模式
function switchMode(mode) {
  currentMode = mode;
  if (mode === 'single') {
    $('#singleDataBtn').addClass('active');
    $('#batchDataBtn').removeClass('active');
    $('#singleDataResult').show();
    $('#batchDataResult').hide();
  } else {
    $('#singleDataBtn').removeClass('active');
    $('#batchDataBtn').addClass('active');
    $('#singleDataResult').hide();
    $('#batchDataResult').show();
  }
}

// 设置预测显示（移除疾病类型映射）
function setupPredictionDisplay() {
  // 创建单个预测条（仅保留单张胸片区域）
  const container = $('#singleDataResult .prediction-container');
  container.empty();
  container.append(`
        <div class="prediction-item">
            <div class="d-flex justify-content-between mb-1">
                <span>预测结果</span>
                <span class="probability-value">-</span>
            </div>
            <div class="progress">
                <div class="progress-bar" role="progressbar"
                     style="width: 0%" aria-valuenow="0"
                     aria-valuemin="0" aria-valuemax="100">
                </div>
            </div>
        </div>
    `);
}

// 更新预测结果
function updatePredictions(predictions) {
  if (currentMode === 'single') {
    updateSinglePrediction(predictions);
  } else {
    updateBatchPredictions(predictions);
  }
}

// 更新单张胸片预测结果
function updateSinglePrediction(prediction) {
  const probability = prediction.probability || 0;
  const probabilityPercentage = (probability * 100).toFixed(1);
  $('#singleDataResult .probability-value').text(probabilityPercentage + '%');
  $('#singleDataResult .progress-bar')
    .css('width', probabilityPercentage + '%')
    .attr('aria-valuenow', probabilityPercentage);
}

// 更新批量预测结果（简化为单图）
function updateBatchPredictions(predictions) {
  const tbody = $('#batchResultsTable');
  tbody.empty();
  predictions.forEach((pred, index) => {
    tbody.append(`
            <tr>
                <td>${index + 1}</td>
                <td><img src="${pred.imageUrl}" alt="胸片" class="img-thumbnail" style="width: 100px;"></td>
                <td>${pred.predictions.join('<br>')}</td> <!-- 修改这里 -->
                <td>
                    <button class="btn btn-sm btn-primary view-details" data-index="${index}">
                        查看详情
                    </button>
                </td>
            </tr>
        `);
  });
  // 绑定详情按钮事件
  $('.view-details').click(function() {
    const index = $(this).data('index');
    showPredictionDetails(predictions[index]);
  });
}

// 显示预测详情（简化为单图）
function showPredictionDetails(prediction) {
  const modal = new bootstrap.Modal(document.getElementById('detailsModal'));
  const detailsContent = document.getElementById('predictionDetails');
  detailsContent.innerHTML = `
        <div class="prediction-item">
            <div class="d-flex justify-content-between mb-1">
                <span>疾病类型</span>
                <span>${prediction.disease}</span>
            </div>
            <div class="d-flex justify-content-between mb-1">
                <span>置信度</span>
                <span>${(prediction.probability * 100).toFixed(1)}%</span>
            </div>
        </div>
    `;
  modal.show();
}

// 加载测试数据（适配胸片结构）
function loadTestData() {
  // 单张测试数据示例
  $('#chestXrayImg').attr('src', testData.singleTest.imageUrl);
  updateSinglePrediction({
    probability: 0.95 // 假设模型返回的置信度
  });
  // 批量测试数据示例
  updateBatchPredictions(testData.batchTest.map(item => ({
    imageUrl: item.imageUrl,
    disease: item.disease, // 直接使用疾病类型
    probability: item.probability
  })));
}

// 页面加载完成后初始化
$(document).ready(function() {
  initPredictPage();
});

document.addEventListener('DOMContentLoaded', function() {
  console.log('DOM加载完成，初始化预测功能...');
  const startPredictBtn = document.getElementById('startPredictBtn');
  const modelSelect = document.getElementById('modelSelect');
  const predictionDetails = document.getElementById('predictionDetails');

  if (!startPredictBtn || !modelSelect || !predictionDetails) {
    console.error('无法找到必要的DOM元素，请检查HTML结构');
    return;
  }

  startPredictBtn.addEventListener('click', async function() {
    try {
      startPredictBtn.disabled = true;
      startPredictBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 识别中...';
      const userName = localStorage.getItem('userName') || '';
      const url = new URL('http://localhost:5000/predict');
      url.searchParams.append('user_name', userName);
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Accept': 'application/json' }
      });
      if (!response.ok) {
        throw new Error(response.status === 404 ? '未找到图片文件，请先上传' : `服务器错误: ${response.status}`);
      }
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.error || '预测失败');
      }
      localStorage.setItem('predictionResults', JSON.stringify(data.patients || []));
      currentData = data.patients || [];
      currentPage = 1;
      await renderTableData();
    } catch (error) {
      alert(error.message || '请求失败，请检查网络');
    } finally {
      startPredictBtn.disabled = false;
      startPredictBtn.innerHTML = '<i class="fas fa-play"></i> 开始识别';
    }
  });

  // 更新分页信息（保留）
  function updatePagination(total) {
    totalPages = Math.ceil(total / PAGE_SIZE);
    const paginationContainer = document.createElement('div');
    // ...（分页逻辑保持不变）
  }

  async function renderTableData() {
    return new Promise((resolve, reject) => {
      try {
        const tbody = document.getElementById('predictionDetails');
        const userName = localStorage.getItem('userName') || '';
        tbody.innerHTML = '';
        if (!currentData || currentData.length === 0) {
          resolve();
          return;
        }
        const start = (currentPage - 1) * PAGE_SIZE;
        const end = Math.min(start + PAGE_SIZE, currentData.length);
        const loadImagePromises = [];
        for (let i = start; i < end; i++) {
          const patient = currentData[i];
          const row = document.createElement('tr');
          // 预加载图片
          const imgPromise = new Promise(resolveImg => {
            const img = new Image();
            img.onload = () => resolveImg();
            img.onerror = () => resolveImg();
            img.src = `http://localhost:5000/upload/img/${userName}/${patient.imageName}`;
          });
          loadImagePromises.push(imgPromise);
          row.innerHTML = `
                    <td>${patient.patientName || ''}</td>
                    <td>
                        <img src="http://localhost:5000/upload/img/${userName}/${patient.imageName}"
                             class="img-thumbnail" alt="胸片" style="width: 100px;">
                    </td>
                    <td>${patient.predictions.join('<br>')}</td> <!-- 修改这里 -->
                `;
          tbody.appendChild(row);
        }
        Promise.all(loadImagePromises).then(() => {
          updatePagination(currentData.length);
          resolve();
        });
      } catch (error) {
        reject(error);
      }
    });
  }
});
