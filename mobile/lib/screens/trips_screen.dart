import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../core/api_client.dart';

class TripsScreen extends StatefulWidget {
  final Map<String, dynamic> vessel;
  const TripsScreen({super.key, required this.vessel});

  @override
  State<TripsScreen> createState() => _TripsScreenState();
}

class _TripsScreenState extends State<TripsScreen> {
  List<Map<String, dynamic>> _trips = [];
  List<Map<String, dynamic>> _crew = [];
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final api = context.read<ApiClient>();
      final results = await Future.wait([
        api.get('/vessels/${widget.vessel['id']}/trips'),
        api.get('/vessels/${widget.vessel['id']}/crew'),
      ]);
      setState(() {
        _trips = (results[0] as List).cast<Map<String, dynamic>>();
        _crew = (results[1] as List).cast<Map<String, dynamic>>();
        _error = null;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _createTrip() async {
    final startCtrl = TextEditingController(text: DateTime.now().toIso8601String().substring(0, 10));
    final endCtrl = TextEditingController(text: DateTime.now().toIso8601String().substring(0, 10));
    final workersCtrl = TextEditingController(text: _crew.isNotEmpty ? '${_crew.length}' : '5');
    final fishCtrl = TextEditingController(text: '0');
    final dieselCtrl = TextEditingController(text: '0');
    final dieselPriceCtrl = TextEditingController(text: '95');
    final iceCtrl = TextEditingController(text: '0');
    final icePriceCtrl = TextEditingController(text: '300');
    final ownerPctCtrl = TextEditingController(text: '60');
    final selectedCrew = _crew.map((c) => int.tryParse(c['id'].toString()) ?? 0).where((id) => id > 0).toSet();

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setModal) => AlertDialog(
          title: const Text('New Trip'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(controller: startCtrl, decoration: const InputDecoration(labelText: 'Start Date (YYYY-MM-DD)')),
                TextField(controller: endCtrl, decoration: const InputDecoration(labelText: 'End Date (YYYY-MM-DD)')),
                if (_crew.isEmpty)
                  TextField(controller: workersCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Crew Count')),
                if (_crew.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  const Align(alignment: Alignment.centerLeft, child: Text('Crew Attendance:', style: TextStyle(fontWeight: FontWeight.bold))),
                  ..._crew.map((c) {
                    final id = int.tryParse(c['id'].toString()) ?? 0;
                    return CheckboxListTile(
                      dense: true,
                      value: selectedCrew.contains(id),
                      title: Text(c['name'].toString()),
                      onChanged: (v) => setModal(() {
                        if (v == true) {
                          selectedCrew.add(id);
                        } else {
                          selectedCrew.remove(id);
                        }
                      }),
                    );
                  }),
                ],
                TextField(controller: fishCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Fish Sold (₹)')),
                TextField(controller: dieselCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Diesel Litres')),
                TextField(controller: dieselPriceCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Diesel ₹/L')),
                TextField(controller: iceCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Ice Blocks')),
                TextField(controller: icePriceCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Ice ₹/Block')),
                if (widget.vessel['category'] == 'BOAT')
                  TextField(controller: ownerPctCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Owner %')),
              ],
            ),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Save Trip')),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      final api = context.read<ApiClient>();
      await api.post('/vessels/${widget.vessel['id']}/trips', {
        'startDate': startCtrl.text.trim(),
        'endDate': endCtrl.text.trim(),
        'workers': selectedCrew.isNotEmpty ? selectedCrew.length : (int.tryParse(workersCtrl.text) ?? 1),
        'crewMemberIds': selectedCrew.toList(),
        'fishSoldAmount': double.tryParse(fishCtrl.text) ?? 0,
        'dieselLitres': double.tryParse(dieselCtrl.text) ?? 0,
        'dieselPricePerLitre': double.tryParse(dieselPriceCtrl.text) ?? 0,
        'iceBlocks': double.tryParse(iceCtrl.text) ?? 0,
        'icePricePerBlock': double.tryParse(icePriceCtrl.text) ?? 0,
        'ownerPct': double.tryParse(ownerPctCtrl.text) ?? 60,
        'owners': 1,
      });
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  void _showTripDetails(Map<String, dynamic> t) {
    showModalBottomSheet(
      context: context,
      builder: (_) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Trip #${t['tripNumber']} · ${t['startDate']} → ${t['endDate']}',
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
            const SizedBox(height: 12),
            Text('Sea Days: ${t['days']} · Crew: ${t['workers']}'),
            Text('Fish Sold: ₹${t['fishSoldAmount'] ?? 0}'),
            Text('Fuel Cost: ₹${t['fuelCost'] ?? 0} | Ice Cost: ₹${t['iceCost'] ?? 0}'),
            Text('Ration + BETA: ₹${t['rationTotal'] ?? 0} | Commission: ₹${t['commissionAmount'] ?? 0}'),
            const Divider(),
            Text('Net After Deductions: ₹${t['netAfterDeductions'] ?? 0}',
                style: const TextStyle(fontWeight: FontWeight.bold, color: Color(0xFF00B4A6))),
            Text('Owner Share: ₹${t['ownerShare'] ?? 0} | Workers Share: ₹${t['workersShare'] ?? 0}'),
            Text('Per Worker Share: ₹${t['perWorkerShare'] ?? 0}'),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) return Center(child: Text(_error!));
    return Stack(
      children: [
        RefreshIndicator(
          onRefresh: _load,
          child: _trips.isEmpty
              ? ListView(children: const [SizedBox(height: 120), Center(child: Text('No trips recorded yet.'))])
              : ListView.builder(
                  padding: const EdgeInsets.all(12),
                  itemCount: _trips.length,
                  itemBuilder: (_, i) {
                    final t = _trips[i];
                    return Card(
                      child: ListTile(
                        onTap: () => _showTripDetails(t),
                        title: Text('Trip #${t['tripNumber']} · ${t['startDate']} → ${t['endDate']}'),
                        subtitle: Text('${t['days']} days · ${t['workers']} crew · Net ₹${t['netAfterDeductions']}'),
                        trailing: Text('₹${t['fishSoldAmount'] ?? 0}',
                            style: const TextStyle(color: Color(0xFF00B4A6), fontWeight: FontWeight.bold)),
                      ),
                    );
                  },
                ),
        ),
        Positioned(
          right: 16,
          bottom: 16,
          child: FloatingActionButton.extended(
            onPressed: _createTrip,
            icon: const Icon(Icons.add),
            label: const Text('New Trip'),
          ),
        ),
      ],
    );
  }
}
