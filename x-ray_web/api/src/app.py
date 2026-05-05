import os
from werkzeug.utils import secure_filename
from flask_cors import CORS
from flask import Flask, request, jsonify, send_from_directory

from model_pre import predict_single_image
from openai import OpenAI
import torchvision.models as models
import torch
from py2neo import Graph

app = Flask(__name__)

# 启用 CORS，允许所有来源的请求
CORS(app)

# 文件夹路径
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
UPLOAD_ORIGIN_FOLDER = os.path.join(BASE_DIR, "upload", "origin-img")
os.makedirs(UPLOAD_ORIGIN_FOLDER, exist_ok=True)
app.config['UPLOAD_ORIGIN_FOLDER'] = UPLOAD_ORIGIN_FOLDER
UPLOAD_PROCESSED_FOLDER = os.path.join(BASE_DIR, "upload", "processed-img")

# 设置允许的文件扩展名
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}


# ------------------Upload------------------

# 判断文件是否符合要求
# 配置上传文件夹路径
UPLOAD_FOLDER = '../upload/img'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER

# 允许的文件扩展名
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg', 'gif'}

def allowed_file(filename):
    """检查文件扩展名是否符合要求"""
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS


@app.route('/upload', methods=['POST'])
def upload_files():
    # 获取上传类型和用户信息
    upload_type = request.form.get('uploadType')
    user_name = request.form.get('user_name')

    if not user_name:
        return jsonify(success=False, error="缺少 user_name")

    # 创建用户目录
    user_folder = os.path.join(app.config['UPLOAD_FOLDER'], user_name)
    os.makedirs(user_folder, exist_ok=True)

    success_files = []
    error_files = []

    # 单图上传：处理胸片图片
    if upload_type == 'single':
        if 'chestXRayUpload' in request.files:
            file = request.files['chestXRayUpload']
            filename = secure_filename(file.filename)

            if file and allowed_file(filename):
                save_path = os.path.join(user_folder, filename)
                file.save(save_path)
                success_files.append(save_path)
            else:
                error_files.append(filename)
        else:
            return jsonify(success=False, error="未找到胸片图片文件")

    # 批量上传：处理多个胸片图片
    elif upload_type == 'batch':
        if 'batchFiles' in request.files:
            for file in request.files.getlist('batchFiles'):
                filename = secure_filename(file.filename)

                if file and allowed_file(filename):
                    save_path = os.path.join(user_folder, filename)
                    file.save(save_path)
                    success_files.append(save_path)
                else:
                    error_files.append(filename)
        else:
            return jsonify(success=False, error="未找到批量上传的文件")

    # 返回上传结果
    if error_files:
        return jsonify(
            success=False,
            uploaded=success_files,
            errors=error_files
        )
    return jsonify(
        success=True,
        uploaded=success_files
    )



# -------------------Prediction-------------------
#

@app.route('/upload/img/<path:filename>')
def serve_image(filename):
    return send_from_directory('../upload/img', filename)



@app.route('/predict', methods=['GET'])
def predict_image():
    try:
        user_name = request.args.get('user_name', '')
        print(f"接收到用户请求: {user_name}")

        if not user_name:
            return jsonify({"success": False, "error": "未提供用户名"}), 400

        user_dir = os.path.join('../upload/img', user_name)
        if not os.path.exists(user_dir):
            return jsonify({"success": False, "error": f"未找到用户 {user_name} 的图片目录"}), 404

        all_patients_predictions = []

        # 获取所有患者文件夹
        patient_folders = [f for f in os.listdir(user_dir) if os.path.isdir(os.path.join(user_dir, f))]

        def process_image(image_path, patient_name):
            pathModel = r"C:\Users\35746\PycharmProjects\pythonProject\jingsai\api\src\weights\best_model_weight.pth.tar"
            top4_dict = predict_single_image(image_path, pathModel, nnArchitecture='DENSE-NET-121', transResize=256,
                                             transCrop=224)

            # 将预测结果转换为"种类: 概率"的字符串列表
            prediction_strings = [f"{name}: {prob}" for name, prob in top4_dict.items()]

            # 将字符串列表作为单独value存储
            all_patients_predictions.append({
                "patientName": patient_name,
                "imageName": os.path.basename(image_path),
                "predictions": prediction_strings,  # 改为字符串列表
                "imagePath": f"/upload/img/{user_name}/{os.path.relpath(image_path, start=user_dir)}"
            })

        # 处理用户目录下的图片（当没有子目录时）
        for filename in os.listdir(user_dir):
            if not filename.lower().endswith(('.png', '.jpg', '.jpeg')):
                continue
            image_path = os.path.join(user_dir, filename)
            process_image(image_path, user_name)

        # 处理患者子目录的图片
        for patient_folder in patient_folders:
            patient_path = os.path.join(user_dir, patient_folder)
            for filename in os.listdir(patient_path):
                if not filename.lower().endswith(('.png', '.jpg', '.jpeg')):
                    continue
                image_path = os.path.join(patient_path, filename)
                process_image(image_path, patient_folder)

        if not all_patients_predictions:
            return jsonify({
                "success": False,
                "error": "所有图片预测均失败"
            }), 500

        return jsonify({
            "success": True,
            "user_name": user_name,
            "patients": all_patients_predictions
        })

    except Exception as e:
        print(f"预测过程中出现错误: {str(e)}")
        return jsonify({
            "success": False,
            "error": str(e)
        }), 500

# ---------------------Report---------------------


# ---------------------chatbot---------------------
# 初始化OpenAI客户端，替换为你的DeepSeek API密钥
client = OpenAI(api_key="sk-8d94c882d2f2419f81eab8a68e1b969c", base_url="https://api.deepseek.com")

@app.route('/ask', methods=['POST'])
def ask():
    data = request.get_json()
    user_message = data.get('message')

    if not user_message:
        return jsonify({'reply': '请提供一个问题'}), 400

    # 使用DeepSeek API获取回复
    try:
        response = client.chat.completions.create(
            model="deepseek-chat",
            messages=[
                {"role": "system", "content": "You are a helpful assistant"},
                {"role": "user", "content": user_message},
            ],
            stream=False
        )

        # 获取并返回AI回复
        bot_reply = response.choices[0].message.content
        return jsonify({'reply': bot_reply})

    except Exception as e:
        return jsonify({'reply': '系统错误，请稍后再试。'}), 500


# ---------------------graph---------------------
# 连接 Neo4j 数据库（请根据实际修改）
graph = Graph("bolt://localhost:7687", auth=("neo4j", "992474895"))


@app.route('/query_graph', methods=['POST'])
def query_kg():
    data = request.get_json()
    keyword = data.get('keyword', '').encode('utf-8').decode('utf-8')
    category = data.get('category', '').encode('utf-8').decode('utf-8')
    relations = data.get('relations', [])

    # 如果没有提供关键词和类别，返回所有节点和关系
    if not keyword or not category:
        cypher = """
        MATCH (n)-[r]->(m)
        RETURN n.name AS source, 
               type(r) AS relation, 
               m.name AS target, 
               labels(m)[0] AS target_label,
               labels(n)[0] AS source_label
        LIMIT 1000  
        """
    else:
        # 如果有查询条件，执行具体查询
        cypher = f"""
        MATCH (n:{category})-[r]-(m)
        WHERE n.name CONTAINS '{keyword}'
        """

        if relations:
            relation_filter = " OR ".join([f"type(r) = '{rel}'" for rel in relations])
            cypher += f" AND ({relation_filter})"

        cypher += """
        RETURN n.name AS source, 
               type(r) AS relation, 
               m.name AS target, 
               labels(m)[0] AS target_label,
               '{category}' AS source_label
        LIMIT 50
        """

    print("Executing Cypher:", cypher)

    try:
        result = graph.run(cypher).data()
        nodes = set()
        edges = []

        for row in result:
            source_label = row.get('source_label', 'Unknown')
            target_label = row.get('target_label', 'Unknown')

            nodes.add((row['source'], source_label))
            nodes.add((row['target'], target_label))

            edges.append({
                "source": row['source'],
                "target": row['target'],
                "relation": row['relation']
            })

        node_list = [{"id": name, "label": label} for name, label in nodes]

        return jsonify({
            "nodes": node_list,
            "edges": edges,
            "message": "Displaying all graph data" if not keyword or not category else "Displaying filtered graph data"
        })

    except Exception as e:
        print(f"Error executing query: {str(e)}")
        return jsonify({
            "error": f"Query failed: {str(e)}",
            "details": "Check your query syntax and database connection"
        }), 500



if __name__ == '__main__':
    app.run(debug=True)
