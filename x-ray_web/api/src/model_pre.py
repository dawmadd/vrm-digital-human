import torch
import torch.nn as nn
from DensenetModel import DenseNet121
import torch.backends.cudnn as cudnn
from torchvision import transforms
from PIL import Image


def predict_single_image(image_path, pathModel, nnArchitecture='DENSE-NET-121', transResize=256, transCrop=224):
    """
    基于原始测试逻辑的单张图像预测
    返回: {类别名称: 概率值}
    """
    CLASS_NAMES = [
        'Atelectasis (肺不张)','Cardiomegaly (心脏肥大)','Effusion (积液)','Infiltration (浸润)','Mass (肿块)','Nodule (结节)',
        'Pneumonia (肺炎)','Pneumothorax (气胸)','Consolidation (实变)','Edema (水肿)','Emphysema (肺气肿)','Fibrosis (纤维化)',
        'Pleural_Thickening (胸膜增厚)','Hernia (疝气)'
    ]

    # 保持原始设备设置
    cudnn.benchmark = True
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    # -------------------- 1. 模型加载（完全保持原逻辑） --------------------
    if nnArchitecture == 'DENSE-NET-121':
        local_weights_path = r'C:\Users\35746\PycharmProjects\pythonProject\jingsai\api\src\weights\densenet121-a639ec97.pth'
        model = DenseNet121(classCount=14, isTrained=True, local_weight_path=local_weights_path).to(device)

        # 原始权重处理逻辑
        modelCheckpoint = torch.load(pathModel)['state_dict']
        for k in list(modelCheckpoint.keys()):
            index = k.rindex('.')
            if (k[index - 1] == '1' or k[index - 1] == '2'):
                modelCheckpoint[k[:index - 2] + k[index - 1:]] = modelCheckpoint[k]
                del modelCheckpoint[k]
        modelCheckpoint = {k.replace('module.', ''): v for k, v in modelCheckpoint.items()}
        model.load_state_dict(modelCheckpoint)

    # -------------------- 2. 数据预处理（保持TenCrop） --------------------
    normalize = transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    transform = transforms.Compose([
        transforms.Resize(transResize),
        transforms.TenCrop(transCrop),
        transforms.Lambda(lambda crops: torch.stack([transforms.ToTensor()(crop) for crop in crops])),
        transforms.Lambda(lambda crops: torch.stack([normalize(crop) for crop in crops]))
    ])

    # -------------------- 3. 预测逻辑（保持原始计算方式） --------------------
    image = Image.open(image_path).convert('RGB')
    input_tensor = transform(image).unsqueeze(0).to(device)  # [1, 10, C, H, W]

    model.eval()
    with torch.no_grad():
        bs, n_crops, c, h, w = input_tensor.size()
        varInput = input_tensor.view(-1, c, h, w)  # 原始代码使用Variable，PyTorch新版已整合

        # 保持原始前向传播逻辑
        out = model(varInput)
        outMean = out.view(bs, n_crops, -1).mean(1)  # 十裁剪平均
        raw_output = outMean.cpu().numpy().flatten()  # 直接使用原始输出

        # 按原始logits值排序并取前4（不转换概率）
        top4 = sorted(zip(CLASS_NAMES, raw_output),
                      key=lambda x: x[1], reverse=True)[:4]

        # 直接输出原始值（保持科学计数法）
        return {name: f"{logit * 100:.2f}%" for name, logit in top4}

# 使用示例
if __name__ == '__main__':
    result = predict_single_image(
        image_path=r"C:\Users\35746\PycharmProjects\pythonProject\jingsai\api\src\text_img\mass\00001119_000.png",
        pathModel=r"C:\Users\35746\PycharmProjects\pythonProject\jingsai\api\src\weights\best_model_weight.pth.tar"
    )
    print(result)
    print("【Top 4 原始logits输出】")
    for name, logit in result.items():
        print(f"{name} : {logit}")