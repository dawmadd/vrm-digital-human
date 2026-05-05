import os
import torch
import torch.nn as nn
from torchvision import models, transforms
from PIL import Image

def get_symbol(out_features=14, multi_gpu=True):      #MULTI_GPU=True,启用多线程并行
    model = models.densenet.densenet121(weights=None)
    # # 加载本地权重文件
    # local_weights_path='densenet121-a639ec97.pth'
    # if local_weights_path:
    #     print(f"Loading weights from local file: {local_weights_path}")
    #     state_dict = torch.load(local_weights_path,weights_only=True)  # 加载本地权重
    #     model.load_state_dict(state_dict,strict=False)  # 将权重加载到模型中
    # else:
    #     raise ValueError("Please provide a valid path to the local weights file.")
    # Replace classifier (FC-1000) with (FC-14)
    model.classifier = nn.Sequential(
        nn.Linear(model.classifier.in_features, out_features),
        nn.Sigmoid())

    if multi_gpu:
        model = nn.DataParallel(model)
    # CUDA
    model.cuda()
    return model

# 定义疾病标签列表（与模型输出顺序对应）
# DISEASE_LABELS = [
#     'Atelectasis', 'Cardiomegaly', 'Consolidation', 'Edema', 'Effusion',
#     'Emphysema', 'Fibrosis', 'Hernia', 'Infiltration', 'Mass', 'Nodule',
#     'Pleural_Thickening', 'Pneumonia', 'Pneumothorax'
# ]
#
# class Model(nn.Module):
#     @classmethod
#     def get_symbol(cls, out_features=14, local_weights_path=None):
#         local_weights_path = '/ai/cunchu/jingsai_data/densenet_model_weight/densenet121-a639ec97.pth'
#         model = models.densenet121(weights=None)  # 不加载预训练权重
#
#         state_dict = torch.load(local_weights_path)  # 加载本地权重
#         model.load_state_dict(state_dict,strict=False)  # 将权重加载到模型中
#
#         model.classifier = nn.Sequential(
#             nn.Linear(model.classifier.in_features, out_features),
#             nn.Sigmoid()  # 使用Sigmoid输出概率（多标签分类）
#         )
#         device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
#         model.to(device)
#         return model
#
# class EyeDiseasePredictor:
#     def __init__(self, model_path):
#         self.transform = transforms.Compose([
#             transforms.Resize(224),
#             transforms.ToTensor(),
#             transforms.Normalize(
#                 mean=[0.485, 0.456, 0.406],
#                 std=[0.229, 0.224, 0.225]
#             )
#         ])
#
#         self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
#         self.model = Model.get_symbol(out_features=14)
#         checkpoint = torch.load(model_path)
#
#         # self.model.load_state_dict(checkpoint['state_dict'])
#         if 'state_dict' in checkpoint:
#             state_dict = checkpoint['state_dict']
#         else:
#             state_dict = checkpoint
#
#         self.model.load_state_dict(state_dict, strict=False)
#         self.model.to(self.device)
#         self.model.eval()
#
#
#
#     def predict(self, image_path):
#
#         try:
#             # 图像加载与预处理
#             image = Image.open(image_path).convert("RGB")
#             image_tensor = self.transform(image).unsqueeze(0).to(self.device)
#
#             # 模型推理
#             with torch.no_grad():
#                 outputs = self.model(image_tensor)
#                 print(outputs.data)
#                 probabilities = outputs.squeeze().cpu().numpy()  # 直接使用原始输出
#             # print(outputs)
#             # 将预测结果存储为字典（键为疾病名称，值为概率）
#             prediction_dict = {
#                 label: float(prob)
#                 for label, prob in zip(DISEASE_LABELS, probabilities)
#             }
#
#             # 找到概率最高的疾病
#             max_disease = max(prediction_dict, key=prediction_dict.get)  # 获取概率最大的疾病名称
#             max_probability = prediction_dict[max_disease]  # 获取对应的最大概率
#             print(prediction_dict)
#             # 返回包含最高概率疾病和概率的字典
#             return {
#                 "disease": max_disease,
#                 "probability": max_probability
#             }
#
#         except Exception as e:
#             print(f"预测失败: {str(e)}")
#             return None

# 使用示例
if __name__ == "__main__":
    azure_chest_xray_sym_test = get_symbol()
    chkpt = torch.load("best_azure_chest_xray_model_v2.pth",weights_only=True)
    azure_chest_xray_sym_test.load_state_dict(chkpt['state_dict'])
    transform = transforms.Compose([
                    transforms.Resize(224),
                    transforms.ToTensor(),
                    transforms.Normalize(
                        mean=[0.485, 0.456, 0.406],
                        std=[0.229, 0.224, 0.225]
                    )
                ])
    image = Image.open('00000001_001.png').convert("RGB")
    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    image_tensor = transform(image).unsqueeze(0).to(device)
    result = azure_chest_xray_sym_test(image_tensor)
    print(result)