import os
import numpy as np
import time
import sys

import torch
import torch.nn as nn
import pandas as pd
import torch.backends.cudnn as cudnn
from collections import OrderedDict
import torchvision
import torchvision.transforms as transforms
import torch.optim as optim
import torch.nn.functional as tfunc
from torch.utils.data import DataLoader
from torch.optim.lr_scheduler import ReduceLROnPlateau
import torch.nn.functional as func

from sklearn.metrics import roc_auc_score

from DensenetModels import DenseNet121
from DatasetGenerator import DatasetGenerator


#-------------------------------------------------------------------------------- 

class ChexnetTrainer ():

    #---- Train the densenet network 
    #---- pathDirData - path to the directory that contains images
    #---- pathFileTrain - path to the file that contains image paths and label pairs (training set)
    #---- pathFileVal - path to the file that contains image path and label pairs (validation set)
    #---- nnArchitecture - model architecture 'DENSE-NET-121', 'DENSE-NET-169' or 'DENSE-NET-201'
    #---- nnIsTrained - if True, uses pre-trained version of the network (pre-trained on imagenet)
    #---- nnClassCount - number of output classes 
    #---- trBatchSize - batch size
    #---- trMaxEpoch - number of epochs
    #---- transResize - size of the image to scale down to (not used in current implementation)
    #---- transCrop - size of the cropped image 
    #---- launchTimestamp - date/time, used to assign unique name for the checkpoint file
    #---- checkpoint - if not None loads the model and continues training
    
    def train (pathDirData, pathFileTrain, pathFileVal, nnArchitecture, nnIsTrained, nnClassCount, trBatchSize, trMaxEpoch, transResize, transCrop, launchTimestamp, checkpoint):

        # 本地的预训练权重文件路径 local_weights_path
        local_weights_path = '/ai/cunchu/jingsai_data/densenet_model_weight/best_model_weight.pth.tar'

        if nnArchitecture == 'DENSE-NET-121':
            model = DenseNet121(classCount=14, local_weight_path=local_weights_path)

        model = torch.nn.DataParallel(model).cuda()
                
        # 设置transform
        normalize = transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
        
        transformList = []
        transformList.append(transforms.RandomResizedCrop(transCrop))      # 随机裁剪并将图像调整为指定大小 (transCrop)
        transformList.append(transforms.RandomHorizontalFlip())     # 以0.5的概率随机水平翻转图像
        transformList.append(transforms.ToTensor())
        transformList.append(normalize)      # 标准化
        transformSequence=transforms.Compose(transformList)

        # 加载数据集
        datasetTrain = DatasetGenerator(pathImageDirectory=pathDirData, pathDatasetFile=pathFileTrain, transform=transformSequence)
        datasetVal =   DatasetGenerator(pathImageDirectory=pathDirData, pathDatasetFile=pathFileVal, transform=transformSequence)
              
        dataLoaderTrain = DataLoader(dataset=datasetTrain, batch_size=trBatchSize, shuffle=True,  num_workers=64, pin_memory=True)
        dataLoaderVal = DataLoader(dataset=datasetVal, batch_size=trBatchSize, shuffle=False, num_workers=64, pin_memory=True)
        
        # 学习率0.0001 ，betas=(0.9, 0.999): 用于计算梯度及其平方的移动平均值的系数
        # eps=1e-08: 为了增加数值稳定性而加在分母的一个项（防止除零错误），weight_decay=1e-5: L2正则化
        optimizer = optim.Adam (model.parameters(), lr=0.0001, betas=(0.9, 0.999), eps=1e-08, weight_decay=1e-5)
        # factor 减少学习率的倍率 ，patience 等待5个epoch没有改善 ，mode 指标越小越好
        scheduler = ReduceLROnPlateau(optimizer, factor = 0.1, patience = 5, mode = 'min')
                
        # 二元交叉熵损失
        loss = torch.nn.BCELoss(size_average = True)
        
        # Load checkpoint（检查点）
        if checkpoint != None:
            modelCheckpoint = torch.load(checkpoint)
            model.load_state_dict(modelCheckpoint['state_dict'])
            optimizer.load_state_dict(modelCheckpoint['optimizer'])

        
        #---- TRAIN THE NETWORK
        
        lossMIN = 100000
        train_loss_all = []
        val_loss_all = []

        for epochID in range (0, trMaxEpoch):
            
            timestampTime = time.strftime("%H%M%S")
            timestampDate = time.strftime("%d%m%Y")
            timestampSTART = timestampDate + '-' + timestampTime
                         
            lossTrain = ChexnetTrainer.epochTrain (model, dataLoaderTrain, optimizer, scheduler, trMaxEpoch, nnClassCount, loss)
            lossVal, losstensor = ChexnetTrainer.epochVal (model, dataLoaderVal, optimizer, scheduler, trMaxEpoch, nnClassCount, loss)
            
            timestampTime = time.strftime("%H%M%S")
            timestampDate = time.strftime("%d%m%Y")
            timestampEND = timestampDate + '-' + timestampTime

            scheduler.step(losstensor.item())
            train_loss_all.append(lossVal)
            val_loss_all.append(lossVal)
            if lossVal < lossMIN:
                lossMIN = lossVal    
                torch.save({'epoch': epochID + 1, 'state_dict': model.state_dict(), 'best_loss': lossMIN, 'optimizer' : optimizer.state_dict()}, '/ai/cunchu/jingsai_data/densenet_model_weight/'+'m-' + launchTimestamp + '.pth.tar')
                print ('Epoch [' + str(epochID + 1) + '] [save] [' + timestampEND + '] loss= ' + str(lossVal))
            else:
                print ('Epoch [' + str(epochID + 1) + '] [----] [' + timestampEND + '] loss= ' + str(lossVal))

        train_process = pd.DataFrame(data={'epoch': range(trMaxEpoch),
                                         'train_loss_all': train_loss_all}
                                   )
        val_process = pd.DataFrame(data={'epoch': range(trMaxEpoch),
                                           'val_loss_all': val_loss_all}
                                           )

        return train_process,val_process

       
    def epochTrain (model, dataLoader, optimizer, scheduler, epochMax, classCount, loss):
        
        model.train()
        lossTrain = 0
        lossTrainNorm = 0
        
        for batchID, (input, target) in enumerate (dataLoader):

            input = input.cuda()
            target = target.cuda()

            output = model(input)
            lossvalue = loss(output, target)

            # 累积损失值
            lossTrain += lossvalue.item()
            lossTrainNorm += 1

            optimizer.zero_grad()
            lossvalue.backward()
            optimizer.step()

            # print train process
            rate = (batchID + 1) / len(dataLoader)
            a = "*" * int(rate * 50)
            b = "." * int((1 - rate) * 50)
            # print("Training:\n")
            print("\rTraining {:^3.0f}%[{}->{}]{:.3f}".format(int(rate * 100), a, b, lossvalue.item()), end="")

            # 计算平均损失
            outLoss = lossTrain / lossTrainNorm

        return outLoss
    #-------------------------------------------------------------------------------- 
        
    def epochVal (model, dataLoader, optimizer, scheduler, epochMax, classCount, loss):

        # 设置模型为评估模式
        model.eval()

        # 初始化累积损失变量
        lossVal = 0
        lossValNorm = 0

        losstensorMean = 0

        # 遍历验证集数据加载器中的每一个batch
        for i, (input, target) in enumerate(dataLoader):
            # 将输入和目标移动到GPU（如果可用）
            input = input.cuda()
            target = target.cuda()

            # 使用torch.no_grad()禁用梯度计算以节省内存和加速计算
            with torch.no_grad():
                output = model(input)
                losstensor = loss(output, target)

            # 累积损失值
            lossVal += losstensor.item()
            lossValNorm += 1

            losstensorMean += losstensor

            # print train process
            rate = (i + 1) / len(dataLoader)
            a = "*" * int(rate * 50)
            b = "." * int((1 - rate) * 50)
            # print("Training:\n")
            print("\rVal {:^3.0f}%[{}->{}]{:.3f}".format(int(rate * 100), a, b, lossVal), end="")

        # 计算平均损失
        outLoss = lossVal / lossValNorm
        losstensorMean = losstensorMean / lossValNorm

        return outLoss, losstensorMean
               
    #--------------------------------------------------------------------------------     
     
    #---- Computes area under ROC curve 
    #---- dataGT - ground truth data
    #---- dataPRED - predicted data
    #---- classCount - number of classes
    
    def computeAUROC (dataGT, dataPRED, classCount):
        
        outAUROC = []
        
        datanpGT = dataGT.cpu().numpy()
        datanpPRED = dataPRED.cpu().numpy()
        
        for i in range(classCount):
            outAUROC.append(roc_auc_score(datanpGT[:, i], datanpPRED[:, i]))
            
        return outAUROC

    # 测试训练好的网络
    # pathDirData - 包含图像的目录路径
    # pathFileTrain - 包含图像路径和标签对的文件路径（训练集）
    # pathFileVal - 包含图像路径和标签对的文件路径（验证集）
    # nnArchitecture - 模型架构 'DENSE-NET-121'
    # nnIsTrained - 如果为 True，则使用网络的预训练版本（在 imagenet 上预训练）
    # nnClassCount - 输出类别的数量
    # trBatchSize - 批量大小
    # trMaxEpoch - 训练周期数（epoch数）
    # transResize - 要缩放到的图像大小
    # transCrop - 裁剪后的图像大小
    # launchTimestamp - 日期/时间，用于为检查点文件分配唯一名称
    # checkpoint - 如果不为 None，则加载模型并继续训练

    def test (pathDirData, pathFileTest, pathModel, nnArchitecture, nnClassCount, nnIsTrained, trBatchSize, transResize, transCrop, launchTimeStamp):


        CLASS_NAMES = [ 'Atelectasis', 'Cardiomegaly', 'Effusion', 'Infiltration', 'Mass', 'Nodule', 'Pneumonia',
                'Pneumothorax', 'Consolidation', 'Edema', 'Emphysema', 'Fibrosis', 'Pleural_Thickening', 'Hernia']

        cudnn.benchmark = True

        # -------------------- SETTINGS: NETWORK ARCHITECTURE, MODEL LOAD
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

        if nnArchitecture == 'DENSE-NET-121':
            # 设置本地权重路径
            local_weights_path = '/ai/cunchu/jingsai_data/densenet_model_weight/densenet121-a639ec97.pth'

            # 实例化模型并自动加载本地 ImageNet 权重
            model = DenseNet121(classCount=14,  local_weight_path=local_weights_path)
            model = model.cuda()

            modelCheckpoint = torch.load(pathModel)['state_dict']
            for k in list(modelCheckpoint.keys()):
                k = k.replace('nor1', 'norm1').replace('nor2', 'norm2')  # 修正键名
                index = k.rindex('.')
                if (k[index - 1] == '1' or k[index - 1] == '2'):
                    modelCheckpoint[k[:index - 2] + k[index - 1:]] = modelCheckpoint[k]
                    del modelCheckpoint[k]
            modelCheckpoint = {k.replace('module.', ''): v for k, v in modelCheckpoint.items()}
            model.load_state_dict(modelCheckpoint)

        #-------------------- SETTINGS: DATA TRANSFORMS, TEN CROPS
        normalize = transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])

        #-------------------- SETTINGS: DATASET BUILDERS
        transformList = []
        transformList.append(transforms.Resize(transResize))
        transformList.append(transforms.TenCrop(transCrop))
        transformList.append(transforms.Lambda(lambda crops: torch.stack([transforms.ToTensor()(crop) for crop in crops])))
        transformList.append(transforms.Lambda(lambda crops: torch.stack([normalize(crop) for crop in crops])))
        transformSequence=transforms.Compose(transformList)

        datasetTest = DatasetGenerator(pathImageDirectory=pathDirData, pathDatasetFile=pathFileTest, transform=transformSequence)
        dataLoaderTest = DataLoader(dataset=datasetTest, batch_size=trBatchSize, num_workers=8, shuffle=False, pin_memory=True)

        outGT = torch.FloatTensor().cuda()
        outPRED = torch.FloatTensor().cuda()

        model.eval()

        # 遍历测试数据加载器中的每一个batch
        for i, (input, target) in enumerate(dataLoaderTest):
            # 将目标标签移动到GPU上
            target = target.cuda()

            # 将当前batch的目标标签拼接到outGT中，用于后续评估
            outGT = torch.cat((outGT, target), 0)

            # 获取输入数据的尺寸信息：[batch_size, n_crops, channels, height, width]
            bs, n_crops, c, h, w = input.size()

            with torch.no_grad():
                # 将输入数据reshape成适合模型输入的形式，并将其移动到GPU上
                varInput = input.view(-1, c, h, w).cuda()

                # 前向传播得到模型输出
                out = model(varInput)

            # 将输出reshape回原始形式，并对每个样本的不同裁剪结果取平均值
            outMean = out.view(bs, n_crops, -1).mean(1)

            # 将当前batch的预测结果拼接到outPRED中，用于后续评估
            outPRED = torch.cat((outPRED, outMean), 0)

            # print test process
            rate = (i + 1) / len(dataLoaderTest)
            a = "*" * int(rate * 50)
            b = "." * int((1 - rate) * 50)
            # print("Training:\n")
            print("\rTesting {:^3.0f}%[{}->{}]".format(int(rate * 100), a, b), end="")

        # 计算每个类别的AUROC
        aurocIndividual = ChexnetTrainer.computeAUROC(outGT, outPRED, nnClassCount)

        # 计算所有类别AUROC的平均值
        aurocMean = np.array(aurocIndividual).mean()

        # 打印AUROC的平均值
        print('AUROC mean ', aurocMean)

        # 打印每个类别的AUROC
        for i in range(len(aurocIndividual)):
            print(CLASS_NAMES[i], ' ', aurocIndividual[i])

        # 返回（虽然这里没有显式的返回值）
        return
#-------------------------------------------------------------------------------- 





