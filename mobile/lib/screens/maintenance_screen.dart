import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';

class MaintenanceScreen extends StatefulWidget {
  final String vesselId;
  const MaintenanceScreen({super.key, required this.vesselId});

  @override
  State<MaintenanceScreen> createState() => _MaintenanceScreenState();
}

class _MaintenanceScreenState extends State<MaintenanceScreen>
    with SingleTickerProviderStateMixin {
  late final TabController _tabs;
  List<Map<String, dynamic>> _equipment = [];
  List<Map<String, dynamic>> _machines = [];
  List<Map<String, dynamic>> _nets = [];
  List<Map<String, dynamic>> _inventory = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _tabs = TabController(length: 4, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabs.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final api = context.read<ApiClient>();
      final results = await Future.wait([
        api.get('/vessels/${widget.vesselId}/equipment'),
        api.get('/vessels/${widget.vesselId}/machines'),
        api.get('/vessels/${widget.vesselId}/nets'),
        api.get('/vessels/${widget.vesselId}/inventory'),
      ]);
      setState(() {
        _equipment = (results[0] as List).cast<Map<String, dynamic>>();
        _machines = (results[1] as List).cast<Map<String, dynamic>>();
        _nets = (results[2] as List).cast<Map<String, dynamic>>();
        _inventory = (results[3] as List).cast<Map<String, dynamic>>();
        _error = null;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addEquipment() async {
    final nameCtrl = TextEditingController();
    final costCtrl = TextEditingController();
    final catCtrl = TextEditingController(text: 'Gear');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Equipment Purchase'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Item Name')),
            TextField(controller: costCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Cost (₹)')),
            TextField(controller: catCtrl, decoration: const InputDecoration(labelText: 'Category')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );
    if (ok != true || nameCtrl.text.trim().isEmpty) return;
    try {
      final api = context.read<ApiClient>();
      await api.post('/vessels/${widget.vesselId}/equipment', {
        'name': nameCtrl.text.trim(),
        'cost': double.tryParse(costCtrl.text) ?? 0,
        'date': DateTime.now().toIso8601String().substring(0, 10),
        'frequency': 'once',
        'category': catCtrl.text.trim().isEmpty ? 'Gear' : catCtrl.text.trim(),
      });
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  Future<void> _addInventoryItem() async {
    final nameCtrl = TextEditingController();
    final unitCtrl = TextEditingController(text: 'pcs');
    final qtyCtrl = TextEditingController(text: '0');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Add Inventory Item'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Item Name')),
            TextField(controller: unitCtrl, decoration: const InputDecoration(labelText: 'Unit (kg/litres/pcs)')),
            TextField(controller: qtyCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Opening Stock')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save')),
        ],
      ),
    );
    if (ok != true || nameCtrl.text.trim().isEmpty) return;
    try {
      final api = context.read<ApiClient>();
      await api.post('/vessels/${widget.vesselId}/inventory', {
        'name': nameCtrl.text.trim(),
        'unit': unitCtrl.text.trim().isEmpty ? 'pcs' : unitCtrl.text.trim(),
        'currentStock': double.tryParse(qtyCtrl.text) ?? 0,
        'minStock': 0,
      });
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: Text(_error!));
    return Column(
      children: [
        TabBar(
          controller: _tabs,
          isScrollable: true,
          tabs: const [
            Tab(text: 'Equipment'),
            Tab(text: 'Machines'),
            Tab(text: 'Nets'),
            Tab(text: 'Inventory'),
          ],
        ),
        Expanded(
          child: TabBarView(
            controller: _tabs,
            children: [
              _buildList(_equipment, 'No equipment recorded.', (e) => ListTile(
                title: Text(e['name']?.toString() ?? ''),
                subtitle: Text('${e['category'] ?? ''} · ${e['purchaseDate'] ?? ''}'),
                trailing: Text('₹${e['cost'] ?? 0}', style: const TextStyle(color: Color(0xFFFF6B35), fontWeight: FontWeight.bold)),
              ), onAdd: _addEquipment),
              _buildList(_machines, 'No machines recorded.', (m) => ListTile(
                title: Text(m['name']?.toString() ?? ''),
                subtitle: Text('Model: ${m['model'] ?? 'N/A'} · Status: ${m['status'] ?? 'active'}'),
              )),
              _buildList(_nets, 'No fishing nets recorded.', (n) => ListTile(
                title: Text(n['name']?.toString() ?? ''),
                subtitle: Text('Mesh: ${n['meshSize'] ?? 'N/A'} · Condition: ${n['condition'] ?? 'good'}'),
              )),
              _buildList(_inventory, 'No inventory items.', (i) => ListTile(
                title: Text(i['name']?.toString() ?? ''),
                subtitle: Text('Unit: ${i['unit'] ?? 'pcs'}'),
                trailing: Text('${i['currentStock'] ?? 0}', style: const TextStyle(color: Color(0xFF00B4A6), fontWeight: FontWeight.bold)),
              ), onAdd: _addInventoryItem),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildList(
    List<Map<String, dynamic>> items,
    String emptyMsg,
    Widget Function(Map<String, dynamic>) tileBuilder, {
    VoidCallback? onAdd,
  }) {
    return Stack(
      children: [
        RefreshIndicator(
          onRefresh: _load,
          child: items.isEmpty
              ? ListView(children: [const SizedBox(height: 120), Center(child: Text(emptyMsg))])
              : ListView.builder(
                  padding: const EdgeInsets.all(12),
                  itemCount: items.length,
                  itemBuilder: (_, i) => Card(child: tileBuilder(items[i])),
                ),
        ),
        if (onAdd != null)
          Positioned(
            right: 16,
            bottom: 16,
            child: FloatingActionButton(
              onPressed: onAdd,
              child: const Icon(Icons.add),
            ),
          ),
      ],
    );
  }
}
